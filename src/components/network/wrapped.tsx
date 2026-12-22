import { useEffect, useMemo, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Camera, Check, Download } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { dumpQuery, madridDay, uploadIssue } from "@/lib/dump";
import { compressImage } from "@/lib/image-compress";
import { useNetwork } from "./shell";

const memo: Record<string, Stage | null> = {};
const WRAPPED_FROM = "2026-12-22";
const MONTH = "2026-12";
type Stage = "circle" | "sweep" | "all" | "share" | "done";

/** Wrapped de diciembre: obliga a subir el DUMP de amigo invisible y enseña el resumen del mes. */
export function WrappedGate() {
  const n = useNetwork();
  const qc = useQueryClient();
  const doneKey = `helvetica-wrapped-dic26-v3:${n.user.id}`;
  const favKey = `${doneKey}:fav`;
  const today = madridDay();
  const active = today >= WRAPPED_FROM;
  const [finished, setFinished] = useState(() => {
    try {
      return localStorage.getItem(doneKey) === "1";
    } catch {
      return false;
    }
  });
  const [stage, setStageRaw] = useState<Stage | null>(() => memo[n.user.id] ?? null);
  const setStage = (next: Stage | null) => {
    memo[n.user.id] = next;
    setStageRaw(next);
  };
  const [favRaw, setFav] = useState<string | null>(() => {
    try {
      return localStorage.getItem(favKey);
    } catch {
      return null;
    }
  });
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const enabled = active && !finished;
  const { data } = useQuery({ ...dumpQuery(MONTH), enabled });
  const photos = useMemo(() => data?.photos ?? [], [data]);
  const mine = useMemo(
    () => photos.filter((p) => p.user_id === n.user.id).sort((a, b) => a.day.localeCompare(b.day)),
    [photos, n.user.id],
  );
  const hasToday = mine.some((p) => p.day === today);
  const everyone = useMemo(() => photos.slice(0, 72), [photos]);
  const paths = useMemo(
    () => Array.from(new Set([...mine.slice(-14), ...everyone].map((p) => p.image_path))),
    [mine, everyone],
  );
  const { data: urls = {} } = useQuery({
    queryKey: ["wrapped-urls", paths.length, paths[0] ?? ""],
    enabled: enabled && paths.length > 0,
    staleTime: 50 * 60 * 1000,
    queryFn: async () => {
      const { data: signed } = await supabase.storage
        .from("network-media")
        .createSignedUrls(paths, 3600);
      const map: Record<string, string> = {};
      (signed ?? []).forEach((s) => {
        if (s.path && s.signedUrl) map[s.path] = s.signedUrl;
      });
      return map;
    },
  });
  const shareRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!enabled || !data || !hasToday || stage) return;
    setStage("circle");
  }, [enabled, data, hasToday, stage]);
  useEffect(() => {
    if (stage === "circle") {
      const t = setTimeout(() => setStage("sweep"), 6200);
      return () => clearTimeout(t);
    }
    if (stage === "sweep") {
      const t = setTimeout(() => setStage("all"), 1500);
      return () => clearTimeout(t);
    }
    return undefined;
  }, [stage]);
  useEffect(() => {
    if (!enabled) return;
    document.documentElement.classList.add("wrapped-lock");
    return () => document.documentElement.classList.remove("wrapped-lock");
  }, [enabled]);

  if (!enabled || !data) return null;

  async function upload(file: File | undefined) {
    if (!file || busy) return;
    const issue = uploadIssue(file.type, file.size);
    if (issue) return setNotice(issue);
    setBusy(true);
    setNotice("");
    try {
      const img = await compressImage(file);
      const bytes = await img.arrayBuffer();
      const hash = Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)), (b) =>
        b.toString(16).padStart(2, "0"),
      ).join("");
      const path = `wall/${n.user.id}/dump/${hash}.${img.type.split("/")[1]}`;
      const { error: se } = await supabase.storage
        .from("network-media")
        .upload(path, img, { upsert: false, contentType: img.type });
      if (se) throw new Error("No se pudo subir. Puede que esa foto ya esté publicada.");
      const { error } = await supabase
        .from("dumps")
        .insert({ user_id: n.user.id, image_path: path, image_hash: hash });
      if (error)
        throw new Error(error.code === "23505" ? "Ya has subido el de hoy." : error.message);
      await qc.invalidateQueries({ queryKey: ["dump"] });
    } catch (e) {
      setNotice(e instanceof Error ? e.message : "No se pudo subir.");
    } finally {
      setBusy(false);
    }
  }
  function finish() {
    try {
      localStorage.setItem(doneKey, "1");
    } catch {
      /* sin almacenamiento */
    }
    setFinished(true);
  }
  function pick(id: string) {
    setFav(id);
    try {
      localStorage.setItem(favKey, id);
    } catch {
      /* sin almacenamiento */
    }
  }
  const circle = mine.slice(-14);
  const favPhoto = everyone.find((p) => p.id === favRaw) ?? null;
  const fav = favPhoto ? favPhoto.id : null;
  const view = stage === "share" && !favPhoto ? "all" : stage;

  return (
    <div className="wrapped" role="dialog" aria-modal="true" aria-label="Wrapped Helvetica">
      {!hasToday && (
        <div className="wrapped-gate">
          <span className="wrapped-kicker">WRAPPED HELVETICA · DIC/26</span>
          <h1>Antes de nada.</h1>
          <p>Sube tu DUMP de amigo invisible para ver tu Wrapped del mes.</p>
          <label className={`primary-button wrapped-upload ${busy ? "is-disabled" : ""}`}>
            <Camera size={18} /> {busy ? "SUBIENDO…" : "SUBIR DUMP DE AMIGO INVISIBLE"}
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              hidden
              disabled={busy}
              onChange={(e) => upload(e.target.files?.[0])}
            />
          </label>
          {notice && <p className="wrapped-notice">{notice}</p>}
        </div>
      )}

      {hasToday && (stage === "circle" || stage === "sweep") && (
        <div className={`wrapped-circle-wrap ${stage === "sweep" ? "is-leaving" : ""}`}>
          <div className="wrapped-ring">
            {circle.map((p, i) => (
              <span
                key={p.id}
                className="wrapped-orbit"
                style={{
                  ["--a" as string]: `${(360 / circle.length) * i}deg`,
                  animationDelay: `${i * 90}ms`,
                }}
              >
                {urls[p.image_path] ? (
                  <img src={urls[p.image_path]} alt="" decoding="async" />
                ) : null}
              </span>
            ))}
          </div>
          <p className="wrapped-count">
            Este mes has subido <b>{mine.length}</b> {mine.length === 1 ? "DUMP" : "DUMPS"}.
          </p>
        </div>
      )}

      {hasToday && stage === "sweep" && <div className="wrapped-sweep" />}

      {hasToday && (view === "all" || view === "share") && (
        <div className="wrapped-all">
          {view === "all" && (
            <>
              <header>
                <h1>WRAPPED HELVETICA: DIC/26</h1>
                <p>Elige tu DUMP favorito del mes.</p>
              </header>
              <div className="wrapped-mosaic">
                {everyone.map((p, i) => (
                  <button
                    type="button"
                    key={p.id}
                    className={`wrapped-tile ${fav === p.id ? "is-fav" : ""}`}
                    style={{ animationDelay: `${Math.min(i, 30) * 40}ms` }}
                    onClick={() => pick(p.id)}
                    aria-pressed={fav === p.id}
                  >
                    {urls[p.image_path] && <img src={urls[p.image_path]} alt="" decoding="async" />}
                    {fav === p.id && <Check size={18} className="wrapped-check" />}
                  </button>
                ))}
              </div>
              <footer>
                <button
                  type="button"
                  className="primary-button"
                  disabled={!fav}
                  onClick={() => setStage("share")}
                >
                  {fav ? "ESTE ES EL MÍO" : "ELIGE UNO"}
                </button>
              </footer>
            </>
          )}
          {view === "share" && favPhoto && (
            <div className="wrapped-share-screen">
              <div className="wrapped-story" ref={shareRef}>
                <span className="wrapped-story-top">WRAPPED HELVETICA: DIC/26</span>
                <div className="wrapped-story-grid">
                  {everyone.map((p) => (
                    <i key={p.id} className={p.id === fav ? "is-fav" : ""}>
                      {urls[p.image_path] && (
                        <img src={urls[p.image_path]} alt="" decoding="async" />
                      )}
                    </i>
                  ))}
                </div>
                <span className="wrapped-story-bottom">Mi DUMP favorito del mes</span>
              </div>
              <p className="wrapped-hint">
                <Download size={14} /> Haz captura de pantalla y compártelo en tu historia de
                Instagram.
              </p>
              <div className="wrapped-actions">
                <button type="button" className="secondary-button" onClick={() => setStage("all")}>
                  CAMBIAR
                </button>
                <button type="button" className="primary-button" onClick={finish}>
                  ENTRAR A HELVETICA
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
