import { useEffect, useState } from "react";
import { useSuspenseQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { ArrowUpRight, Camera, Flame, Trophy, Clock3, X, Sparkles } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { dumpQuery, madridDay, uploadIssue } from "@/lib/dump";
import { useNetwork, SectionTitle, Avatar } from "./shell";
function Photo({ path, onClick }: { path: string; onClick?: (url: string) => void }) {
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
    <img
      src={url}
      alt="Fotografía diaria de DUMP."
      loading="lazy"
      decoding="async"
      onClick={onClick ? () => onClick(url) : undefined}
      className={onClick ? "dump-photo-zoomable" : undefined}
    />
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
  const [today, setToday] = useState(() => madridDay());
  const [month, setMonth] = useState(() => madridDay().slice(0, 7));
  const [selected, setSelected] = useState(() => madridDay());
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [lightbox, setLightbox] = useState<{
    url: string;
    username: string;
    time: string;
  } | null>(null);

  useEffect(() => {
    const syncDay = () => {
      const currentDay = madridDay();
      setToday((prev) => {
        if (prev !== currentDay) {
          setMonth(currentDay.slice(0, 7));
          setSelected(currentDay);
          void qc.invalidateQueries({ queryKey: ["dump"] });
        }
        return currentDay;
      });
    };
    const timer = window.setInterval(syncDay, 30000);
    const onVisible = () => {
      if (document.visibilityState === "visible") syncDay();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [qc]);

  const { data } = useSuspenseQuery(dumpQuery(month));
  const mine = data.ranking.find((r) => r.id === n.user.id);
  const posted = data.photos.some((p) => p.user_id === n.user.id && p.day === today);
  const todayPhotos = data.photos.filter((p) => p.day === today);
  const past = month < today.slice(0, 7);
  const wrongDaySelected = Boolean(selected && selected !== today);
  const uploadBlocked = busy || posted || past || wrongDaySelected;
  const count = new Date(Number(month.slice(0, 4)), Number(month.slice(5, 7)), 0).getDate();
  const offset = (new Date(`${month}-01T12:00:00`).getDay() + 6) % 7;
  async function upload(file: File | undefined) {
    if (!file) return;
    const currentDay = madridDay();
    if (month !== currentDay.slice(0, 7) || (selected && selected !== currentDay)) {
      setNotice(`Solo puedes tomar y subir foto el día de hoy (${currentDay}).`);
      return;
    }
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
          <div className="dump-upload-topline">
            <span className="eyebrow">{today} / HORA DE MADRID</span>
            <span className="dump-circle-pill">
              <Sparkles size={12} /> {todayPhotos.length}/{n.profiles.length} HOY
            </span>
          </div>
          <h2>{posted ? "HOY YA ESTÁS." : "QUE NO SE PIERDA EL DÍA."}</h2>
          <p>Una foto de clase o de tu vida fuera. Cierre a las 00:00 de Madrid.</p>
          {todayPhotos.length > 0 && (
            <div className="dump-today-avatars" aria-label="Miembros que ya subieron foto hoy">
              {todayPhotos.map((p) => {
                const member = n.profiles.find((x) => x.id === p.user_id);
                return <Avatar key={p.id} profile={member} size="small" />;
              })}
              <span>
                <Clock3 size={12} /> {posted ? "Tu racha de hoy está asegurada" : "Sube la tuya antes de medianoche"}
              </span>
            </div>
          )}
          <div className="dump-upload-actions">
            <label className={`primary-button dump-file ${uploadBlocked ? "is-disabled" : ""}`}>
              <Camera size={18} />
              {busy
                ? "PUBLICANDO…"
                : posted
                  ? "FOTO DE HOY PUBLICADA"
                  : past || wrongDaySelected
                    ? "SOLO DISPONIBLE HOY"
                    : "TOMAR FOTO DEL DÍA"}
              <input
                aria-label="Tomar foto del día"
                type="file"
                accept="image/*"
                capture="environment"
                disabled={uploadBlocked}
                onChange={(e) => upload(e.target.files?.[0])}
              />
            </label>
          </div>
          {wrongDaySelected && (
            <p role="status">
              Estás viendo el {selected}. Solo se pueden tomar fotos en el día actual ({today}).
            </p>
          )}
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
              .map((p) => {
                const author = n.profiles.find((x) => x.id === p.user_id);
                const formattedTime = new Date(p.created_at).toLocaleString("es-ES", {
                  timeZone: "Europe/Madrid",
                  day: "numeric",
                  month: "short",
                  hour: "2-digit",
                  minute: "2-digit",
                });
                return (
                  <figure key={p.id} className="panel dump-photo-card">
                    {p.day === today && <span className="dump-today-badge">HOY</span>}
                    <Photo
                      path={p.image_path}
                      onClick={(url) =>
                        setLightbox({
                          url,
                          username: author?.username ?? "miembro",
                          time: formattedTime,
                        })
                      }
                    />
                    <figcaption>
                      <Avatar profile={author} size="small" />
                      <div>
                        <b>@{author?.username}</b>
                        <span>{formattedTime}</span>
                      </div>
                    </figcaption>
                  </figure>
                );
              })}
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
            <div className={`dump-rank-row ${r.current > 0 ? "has-streak" : ""}`} key={r.id}>
              <span>{String(r.rank).padStart(2, "0")}</span>
              <div>
                <b>
                  @{r.username}{" "}
                  {r.current > 0 && (
                    <span className="dump-streak-fire" title={`${r.current} días de racha`}>
                      {r.current >= 7 ? "🔥🔥" : "🔥"} {r.current}
                    </span>
                  )}
                </b>
                <small>
                  {r.total} fotos · {r.current > 0 ? `racha activa` : "sin racha hoy"}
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
      {lightbox && (
        <div
          className="modal-backdrop dump-lightbox-backdrop"
          onClick={() => setLightbox(null)}
          role="dialog"
          aria-modal="true"
          aria-label={`Foto de @${lightbox.username}`}
        >
          <div className="dump-lightbox" onClick={(e) => e.stopPropagation()}>
            <header>
              <div>
                <b>@{lightbox.username}</b>
                <span>{lightbox.time}</span>
              </div>
              <button
                type="button"
                className="icon-button"
                aria-label="Cerrar foto"
                onClick={() => setLightbox(null)}
              >
                <X size={20} />
              </button>
            </header>
            <img src={lightbox.url} alt={`DUMP. de @${lightbox.username}`} />
          </div>
        </div>
      )}
    </>
  );
}
