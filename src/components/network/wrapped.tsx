import { useEffect, useMemo, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowRight, Camera, Check, Download, Images, Sparkles } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { dumpQuery, madridDay, uploadIssue } from "@/lib/dump";
import { compressImage } from "@/lib/image-compress";
import { useNetwork } from "./shell";

const thumbCache = new Map<string, string>();
const thumbListeners = new Set<() => void>();
let thumbBusy = 0;
const thumbQueue: Array<() => Promise<void>> = [];
function pumpThumbs() {
  while (thumbBusy < 3 && thumbQueue.length) {
    const job = thumbQueue.shift()!;
    thumbBusy++;
    void job().finally(() => {
      thumbBusy--;
      pumpThumbs();
    });
  }
}
/** Reduce cada foto a una miniatura pequeña: decodificar 70 fotos enteras tumba el móvil. */
function requestThumb(key: string, url: string, size: number) {
  if (thumbCache.has(key)) return;
  thumbCache.set(key, "");
  thumbQueue.push(
    () =>
      new Promise<void>((resolve) => {
        const img = new Image();
        img.decoding = "async";
        img.crossOrigin = "anonymous";
        img.onload = () => {
          try {
            const side = Math.min(img.naturalWidth, img.naturalHeight);
            const c = document.createElement("canvas");
            c.width = c.height = size;
            c.getContext("2d")?.drawImage(
              img,
              (img.naturalWidth - side) / 2,
              (img.naturalHeight - side) / 2,
              side,
              side,
              0,
              0,
              size,
              size,
            );
            c.toBlob(
              (b) => {
                if (b) thumbCache.set(key, URL.createObjectURL(b));
                img.src = "";
                thumbListeners.forEach((f) => f());
                resolve();
              },
              "image/jpeg",
              0.6,
            );
          } catch {
            thumbCache.set(key, url);
            thumbListeners.forEach((f) => f());
            resolve();
          }
        };
        img.onerror = () => {
          thumbCache.set(key, url);
          thumbListeners.forEach((f) => f());
          resolve();
        };
        img.src = url;
      }),
  );
  pumpThumbs();
}
function useThumb() {
  const [, bump] = useState(0);
  useEffect(() => {
    const f = () => bump((v) => v + 1);
    thumbListeners.add(f);
    return () => {
      thumbListeners.delete(f);
    };
  }, []);
  return (path: string, urls: Record<string, string>, big = false) => {
    const key = big ? `${path}#big` : path;
    const u = urls[path];
    if (u) requestThumb(key, u, big ? 480 : 144);
    return thumbCache.get(key) || "";
  };
}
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
  const everyone = useMemo(() => photos, [photos]);
  const paths = useMemo(
    () => Array.from(new Set([...mine.slice(-12), ...everyone].map((p) => p.image_path))),
    [mine, everyone],
  );
  const { data: urls = {} } = useQuery({
    queryKey: ["wrapped-urls", paths],
    enabled: enabled && paths.length > 0,
    staleTime: 35 * 60 * 1000,
    refetchInterval: 35 * 60 * 1000,
    refetchOnWindowFocus: true,
    retry: 2,
    queryFn: async () => {
      const { data: signed, error } = await supabase.storage
        .from("network-media")
        .createSignedUrls(paths, 3600);
      if (error) throw error;
      const map: Record<string, string> = {};
      (signed ?? []).forEach((s) => {
        if (s.path && s.signedUrl) map[s.path] = s.signedUrl;
      });
      return map;
    },
  });
  const shareRef = useRef<HTMLDivElement>(null);
  const thumb = useThumb();

  useEffect(() => {
    const open = () => {
      try {
        localStorage.removeItem(doneKey);
      } catch {
        /* sin almacenamiento */
      }
      setStage("circle");
      setFinished(false);
    };
    window.addEventListener("helvetica:open-wrapped", open);
    return () => window.removeEventListener("helvetica:open-wrapped", open);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [doneKey]);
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
    memo[n.user.id] = null;
    setStageRaw(null);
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
  const circle = mine.slice(-12);
  const favPhoto = everyone.find((p) => p.id === favRaw) ?? null;
  const fav = favPhoto ? favPhoto.id : null;
  const view = stage === "share" && !favPhoto ? "all" : stage;

  return (
    <div className="wrapped" role="dialog" aria-modal="true" aria-label="Wrapped Helvetica">
      {!hasToday && (
        <div className="wrapped-gate">
          <span className="wrapped-kicker">HELVETICA RECAP ✳ DICIEMBRE 2026</span>
          <h1>Un mes. Mil momentos.</h1>
          <p>Tu diciembre en Helvetica, contado a través de los DUMPS que lo hicieron.</p>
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
                {thumb(p.image_path, urls) ? (
                  <img src={thumb(p.image_path, urls)} alt="" decoding="async" />
                ) : null}
              </span>
            ))}
          </div>
          <p className="wrapped-count">
            Tu diciembre dejó <b>{mine.length}</b> {mine.length === 1 ? "DUMP" : "DUMPS"} en tu colección.
          </p>
        </div>
      )}

      {hasToday && stage === "sweep" && <div className="wrapped-sweep" />}

      {hasToday && (view === "all" || view === "share") && (
        <div className={`wrapped-all ${view === "share" ? "is-sharing" : "is-gallery"}`}>
          {view === "all" && (
            <section className="recap-mobile-layout" aria-label="Tu resumen de diciembre">
              <header className="recap-header">
                <div className="recap-brandline">
                  <span className="wrapped-kicker">HELVETICA / RECAP 2026</span>
                  <span className="recap-edition">VOL. 12 — DICIEMBRE</span>
                </div>
                <h1>Un mes que<br /><em>merece quedarse.</em></h1>
                <p>Todos esos pequeños momentos, reunidos en un solo lugar.</p>
                <div className="recap-progress">
                  <span><b>{everyone.length}</b> DUMPS EN EL ARCHIVO</span>
                  <span>{fav ? "01 / 01 SELECCIONADO" : "ELIGE TU FAVORITO"}</span>
                </div>
              </header>

              <div className="recap-feature-wrap">
                <div className="recap-feature-label"><Sparkles size={13} /> TU MOMENTO DESTACADO</div>
                {favPhoto ? (
                  <button type="button" className="recap-feature" onClick={() => setStage("share")} aria-label="Ver y compartir tu momento destacado">
                    <img src={thumb(favPhoto.image_path, urls, true) || urls[favPhoto.image_path] || ""} alt="Tu DUMP destacado" />
                    <span className="recap-feature-shade" />
                    <span className="recap-feature-caption">
                      <small>EL DUMP QUE DEFINE TU DICIEMBRE</small>
                      <strong>Este momento.<br />Esta historia.</strong>
                      <span className="recap-feature-cta">PREPARAR MI RECAP <ArrowRight size={15} /></span>
                    </span>
                    <span className="recap-feature-mark"><Check size={17} /></span>
                  </button>
                ) : (
                  <div className="recap-feature-empty">
                    <Images size={30} />
                    <strong>Tu historia empieza aquí</strong>
                    <span>Elige una foto de la colección para destacarla.</span>
                  </div>
                )}
              </div>

              <div className="recap-gallery-heading">
                <div><span className="wrapped-kicker">EL ÁLBUM</span><h2>Momentos del mes</h2></div>
                <span>{everyone.length} FOTOS</span>
              </div>
              <div className="recap-gallery" role="group" aria-label="Selecciona tu foto favorita">
                {everyone.map((p, i) => (
                  <button
                    type="button"
                    key={p.id}
                    className={`recap-thumb ${fav === p.id ? "is-selected" : ""}`}
                    style={{ animationDelay: `${Math.min(i, 30) * 35}ms` }}
                    onClick={() => pick(p.id)}
                    aria-pressed={fav === p.id}
                    aria-label={`Seleccionar foto ${i + 1}`}
                  >
                    {thumb(p.image_path, urls) && <img src={thumb(p.image_path, urls)} alt="" decoding="async" />}
                    <span className="recap-thumb-check"><Check size={14} /></span>
                  </button>
                ))}
              </div>
              <footer className="recap-bottom-bar">
                <div className="recap-bottom-copy">
                  <span>{fav ? "TU ELECCIÓN" : "TU RECAP"}</span>
                  <strong>{fav ? "Ya tienes tu momento." : "Elige una foto para empezar."}</strong>
                </div>
                <button type="button" className="primary-button recap-continue" disabled={!fav} onClick={() => setStage("share")}>
                  CONTINUAR <ArrowRight size={16} />
                </button>
              </footer>
            </section>
          )}
          {view === "share" && favPhoto && (
            <div className="wrapped-share-screen">
              <div className="wrapped-story" ref={shareRef}>
                <span className="wrapped-story-top">HELVETICA · RECAP 2026</span>
                <div
                  className="wrapped-story-grid"
                  style={{
                    ["--cols" as string]:
                      everyone.length <= 36 ? 6 : everyone.length <= 80 ? 9 : 12,
                    ["--fav" as string]: everyone.length <= 36 ? 3 : everyone.length <= 80 ? 4 : 5,
                  }}
                >
                  {everyone.map((p) => (
                    <i key={p.id} className={p.id === fav ? "is-fav" : ""}>
                      {thumb(p.image_path, urls, p.id === fav) && (
                        <img src={thumb(p.image_path, urls, p.id === fav)} alt="" decoding="async" />
                      )}
                    </i>
                  ))}
                </div>
                <span className="wrapped-story-bottom">Un diciembre para guardar.</span>
              </div>
              <p className="wrapped-hint"><Download size={14} /> Haz una captura y compártela en tu historia de Instagram.</p>
              <div className="wrapped-actions">
                <button type="button" className="secondary-button" onClick={() => setStage("all")}>VOLVER AL ÁLBUM</button>
                <button type="button" className="primary-button" onClick={finish}>ENTRAR A HELVETICA</button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export function WrappedCard() {
  if (madridDay() < WRAPPED_FROM) return null;
  return (
    <button
      type="button"
      className="wrapped-card"
      onClick={() => window.dispatchEvent(new CustomEvent("helvetica:open-wrapped"))}
    >
      <span className="wrapped-kicker">✳ DICIEMBRE 2026</span>
      <b>Tu mes. Tu historia.</b>
      <small>Abre tu recap de Helvetica y guarda tu momento favorito.</small>
    </button>
  );
}
