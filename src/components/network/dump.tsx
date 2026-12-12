import { useEffect, useState } from "react";
import { useSuspenseQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { Camera, Flame, Trophy, ArrowUpRight } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { dumpQuery, madridDay, uploadIssue } from "@/lib/dump";
import { useNetwork, SectionTitle, Avatar } from "./shell";
function Photo({ path }: { path: string }) {
  const [url, setUrl] = useState("");
  useEffect(() => {
    let active = true;
    supabase.storage
      .from("network-media")
      .createSignedUrl(path, 3600)
      .then(({ data }) => {
        if (active) setUrl(data?.signedUrl ?? "");
      });
    return () => {
      active = false;
    };
  }, [path]);
  return url ? (
    <img src={url} alt="Fotografía diaria de DUMP." loading="lazy" />
  ) : (
    <div className="dump-photo-loading">CARGANDO FOTO…</div>
  );
}
export function DumpPreview() {
  const n = useNetwork();
  const today = madridDay();
  const { data } = useSuspenseQuery(dumpQuery(today.slice(0, 7)));
  const me = data.ranking.find((r) => r.id === n.user.id);
  return (
    <Link to="/dump" className="dump-promo">
      <span className="eyebrow">
        EL MOMENTO DEL DÍA <Camera size={18} />
      </span>
      <h2>
        DUMP<span>.</span>
      </h2>
      <p>
        {data.photos.some((p) => p.user_id === n.user.id && p.day === today)
          ? "Tu foto de hoy ya está dentro."
          : "Una foto. Cada día. Entre nosotros."}
      </p>
      <span>
        {me?.current ?? 0} DÍAS DE RACHA <ArrowUpRight size={20} />
      </span>
    </Link>
  );
}
export function DumpPage() {
  const n = useNetwork();
  const qc = useQueryClient();
  const today = madridDay();
  const [month, setMonth] = useState(today.slice(0, 7));
  const [selected, setSelected] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const { data } = useSuspenseQuery(dumpQuery(month));
  const mine = data.ranking.find((r) => r.id === n.user.id);
  const posted = data.photos.some((p) => p.user_id === n.user.id && p.day === today);
  const past = month < today.slice(0, 7);
  const count = new Date(Number(month.slice(0, 4)), Number(month.slice(5, 7)), 0).getDate();
  const offset = (new Date(`${month}-01T12:00:00`).getDay() + 6) % 7;
  async function upload(file: File | undefined) {
    if (!file) return;
    const issue = uploadIssue(file.type, file.size);
    if (issue) {
      setNotice(issue);
      return;
    }
    setBusy(true);
    setNotice("");
    try {
      const bytes = await file.arrayBuffer();
      const hash = Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)), (b) =>
        b.toString(16).padStart(2, "0"),
      ).join("");
      const path = `wall/${n.user.id}/dump/${hash}.${file.type.split("/")[1]}`;
      const { error: storageError } = await supabase.storage
        .from("network-media")
        .upload(path, file, { upsert: false });
      if (storageError)
        throw new Error("No se pudo subir. Puede que esta fotografía ya esté publicada.");
      const { error } = await supabase
        .from("dumps")
        .insert({ user_id: n.user.id, image_path: path, image_hash: hash });
      if (error)
        throw new Error(
          error.code === "23505"
            ? "Ya has publicado hoy o esta fotografía está repetida."
            : error.message,
        );
      await qc.invalidateQueries({ queryKey: ["dump"] });
      setNotice("Tu DUMP. está publicado. Cuenta para la racha de hoy.");
    } catch (e) {
      setNotice(e instanceof Error ? e.message : "No se pudo publicar.");
    } finally {
      setBusy(false);
    }
  }
  useEffect(() => {
    const channel = supabase
      .channel(`dump-${n.user.id}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "dumps" }, () =>
        qc.invalidateQueries({ queryKey: ["dump"] }),
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [n.user.id, qc]);
  return (
    <>
      <SectionTitle title="DUMP." description="Tu día, sin filtro. Una fotografía. Un círculo." />
      <div className="dump-top">
        <section className="dump-upload panel">
          <span className="eyebrow">{today} / HORA DE MADRID</span>
          <h2>{posted ? "HOY YA ESTÁS." : "QUE NO SE PIERDA EL DÍA."}</h2>
          <p>Una foto de clase o de tu vida fuera. Cierre a las 00:00 de Madrid.</p>
          <label className="primary-button dump-file">
            <Camera size={18} />
            {busy ? "PUBLICANDO…" : posted ? "FOTO DE HOY PUBLICADA" : "SUBIR FOTO DEL DÍA"}
            <input
              aria-label="Subir foto del día"
              type="file"
              accept="image/jpeg,image/png,image/webp"
              disabled={busy || posted || past}
              onChange={(e) => upload(e.target.files?.[0])}
            />
          </label>
          <label className="secondary-button dump-file">
            HACER UNA FOTO
            <input
              aria-label="Hacer una foto"
              type="file"
              accept="image/*"
              capture="environment"
              disabled={busy || posted || past}
              onChange={(e) => upload(e.target.files?.[0])}
            />
          </label>
          {notice && <p role="status">{notice}</p>}
        </section>
        <div className="dump-stats">
          <div className="panel">
            <Flame />
            <strong>{mine?.current ?? 0}</strong>
            <span>RACHA ACTUAL</span>
          </div>
          <div className="panel">
            <Trophy />
            <strong>{mine?.best ?? 0}</strong>
            <span>MEJOR RACHA DEL MES</span>
          </div>
          <div className="panel">
            <Camera />
            <strong>{mine?.total ?? 0}</strong>
            <span>TUS FOTOS DEL MES</span>
          </div>
        </div>
      </div>
      <div className="dump-month">
        <h2>EL ARCHIVO DEL CÍRCULO</h2>
        <input
          aria-label="Mes de DUMP."
          type="month"
          max={today.slice(0, 7)}
          value={month}
          onChange={(e) => {
            if (/^\d{4}-\d{2}$/.test(e.target.value) && e.target.value <= today.slice(0, 7)) {
              setMonth(e.target.value);
              setSelected("");
            }
          }}
        />
      </div>
      <div className="dump-layout">
        <section>
          <div className="dump-calendar panel">
            {["L", "M", "X", "J", "V", "S", "D"].map((d, i) => (
              <span key={i}>{d}</span>
            ))}
            {Array.from({ length: offset }, (_, i) => (
              <i key={`empty${i}`} />
            ))}
            {Array.from({ length: count }, (_, i) => {
              const day = `${month}-${String(i + 1).padStart(2, "0")}`;
              const amount = data.photos.filter((p) => p.day === day).length;
              return (
                <button
                  key={day}
                  className={`${amount ? "halftone-day" : ""} ${selected === day ? "selected" : ""}`}
                  aria-label={`${day}: ${amount} fotos`}
                  aria-pressed={selected === day}
                  onClick={() => setSelected(selected === day ? "" : day)}
                >
                  <b>{i + 1}</b>
                  <small>{amount ? `${amount} ${amount === 1 ? "foto" : "fotos"}` : "—"}</small>
                </button>
              );
            })}
          </div>
          <div className="dump-gallery">
            {data.photos
              .filter((p) => !selected || p.day === selected)
              .map((p) => (
                <figure key={p.id} className="panel">
                  <Photo path={p.image_path} />
                  <figcaption>
                    <Avatar profile={n.profiles.find((x) => x.id === p.user_id)} size="small" />
                    <div>
                      <b>@{n.profiles.find((x) => x.id === p.user_id)?.username}</b>
                      <span>
                        {new Date(p.created_at).toLocaleString("es-ES", {
                          timeZone: "Europe/Madrid",
                          day: "numeric",
                          month: "short",
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </span>
                    </div>
                  </figcaption>
                </figure>
              ))}
          </div>
          {!data.photos.filter((p) => !selected || p.day === selected).length && (
            <div className="empty-state panel">
              <Camera />
              <h3>TODAVÍA NO HAY FOTOS.</h3>
              <p>Los momentos reales empiezan contigo.</p>
            </div>
          )}
        </section>
        <aside className="panel dump-ranking">
          <span className="eyebrow">{past ? "RESULTADO MENSUAL" : "COMPETICIÓN EN CURSO"}</span>
          <h2>LA RACHA MANDA.</h2>
          <p>
            {past
              ? "Ganadores definitivos: la mejor racha del mes."
              : `${count - Number(today.slice(-2))} días para cerrar el mes.`}{" "}
            Los empates comparten victoria.
          </p>
          {past && (
            <div className="dump-winner">
              <Trophy />
              {data.ranking.some((r) => r.best > 0)
                ? data.ranking
                    .filter((r) => r.rank === 1)
                    .map((r) => `@${r.username}`)
                    .join(" + ")
                : "SIN GANADOR: NO HUBO FOTOS"}
            </div>
          )}
          {data.ranking.map((r) => (
            <div className="dump-rank-row" key={r.id}>
              <span>{String(r.rank).padStart(2, "0")}</span>
              <div>
                <b>@{r.username}</b>
                <small>
                  {r.total} fotos · {r.current} racha actual
                </small>
              </div>
              <strong>
                {r.best}
                <small>días</small>
              </strong>
            </div>
          ))}
          <p>
            Si faltas un día, tu racha actual se rompe. Tu mejor racha permanece. El día 1 empieza
            otra competición.
          </p>
        </aside>
      </div>
    </>
  );
}
