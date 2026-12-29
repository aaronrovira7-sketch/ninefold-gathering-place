import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useQuery, useSuspenseQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { CameraCapture } from "./camera-capture";
import {
  ArrowUpRight,
  Camera,
  Flame,
  Trophy,
  Clock3,
  X,
  Sparkles,
  CheckCircle2,
  BellRing,
  ImagePlus,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { dumpQuery, madridDay, uploadIssue } from "@/lib/dump";
import { notifyMember } from "@/lib/pwa-notifications";
import { compressImage } from "@/lib/image-compress";
import { useNetwork, SectionTitle, Avatar, DumpChatsSwitch } from "./shell";
import { MobileStories } from "./mobile-home";
function Photo({ path, onClick }: { path: string; onClick?: (url: string) => void }) {
  const qc = useQueryClient();
  const { data: url = "" } = useQuery({
    queryKey: ["signed-private-image", path],
    queryFn: async () => {
      const { data, error } = await supabase.storage
        .from("network-media")
        .createSignedUrl(path, 3600);
      if (error) throw error;
      return data.signedUrl;
    },
    staleTime: 35 * 60 * 1000,
    gcTime: 45 * 60 * 1000,
    refetchOnWindowFocus: true,
    retry: 2,
  });
  return url ? (
    <img
      src={url}
      alt="Fotografía diaria de DUMP."
      loading="lazy"
      decoding="async"
      onClick={onClick ? () => onClick(url) : undefined}
      className={onClick ? "dump-photo-zoomable" : undefined}
      onError={() => void qc.invalidateQueries({ queryKey: ["signed-private-image", path] })}
    />
  ) : (
    <div className="dump-photo-loading">CARGANDO FOTO…</div>
  );
}
export function DumpStreakBanner() {
  const n = useNetwork();
  const today = madridDay();
  const { data } = useSuspenseQuery(dumpQuery(today.slice(0, 7)));
  const me = data.ranking.find((r) => r.id === n.user.id);
  const posted = data.photos.some((p) => p.user_id === n.user.id && p.day === today);
  const todayCount = data.photos.filter((p) => p.day === today).length;
  return (
    <Link to="/dump" className="dump-home-banner">
      <div className="dump-home-banner-top">
        <span className="dump-home-banner-title">
          <Flame size={15} fill="currentColor" />
          RACHA: {me?.current ?? 0} {me?.current === 1 ? "DÍA" : "DÍAS"} ·{" "}
          {posted ? "¡FOTO SUBIDA HOY!" : "¡FALTA TU FOTO HOY!"}
        </span>
      </div>
      <div className="dump-home-banner-bottom">
        <div className="dump-home-banner-avatars">
          {n.profiles.slice(0, 5).map((p) => (
            <Avatar key={p.id} profile={p} size="small" />
          ))}
          <span>
            {todayCount}/{n.profiles.length} hoy
          </span>
        </div>
        <span className="dump-home-banner-cta">
          <Camera size={14} /> {posted ? "VER DUMP." : "TOMAR FOTO"}
        </span>
      </div>
    </Link>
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
    if (lightbox) document.body.classList.add("helvetica-immersive-viewer");
    else document.body.classList.remove("helvetica-immersive-viewer");
    return () => document.body.classList.remove("helvetica-immersive-viewer");
  }, [lightbox]);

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
  const meProfile = n.profiles.find((p) => p.id === n.user.id);
  const mine = data.ranking.find((r) => r.id === n.user.id);
  const posted = data.photos.some((p) => p.user_id === n.user.id && p.day === today);
  const todayPhotos = data.photos.filter((p) => p.day === today);
  const activeFriends = data.ranking.filter((r) => r.current > 0).length;
  const bestRecord = data.ranking.reduce((max, r) => Math.max(max, r.best), 0);
  const groupProgress = n.profiles.length
    ? Math.round((todayPhotos.length / n.profiles.length) * 100)
    : 0;
  const [cameraOpen, setCameraOpen] = useState(false);
  const [reminded, setReminded] = useState<Record<string, boolean>>({});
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
      const upload = await compressImage(file, 1600, 0.8, true).catch(() => {
        throw new Error(
          "Tu navegador no puede leer esta foto (formato HEIC). Haz una captura de la foto o elige otra en JPG.",
        );
      });
      if (!["image/jpeg", "image/png", "image/webp", "image/gif"].includes(upload.type))
        throw new Error("Formato de foto no compatible. Prueba con JPG, PNG o WebP.");
      const bytes = await upload.arrayBuffer();
      const hash = Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)), (b) =>
        b.toString(16).padStart(2, "0"),
      ).join("");
      const path = `wall/${n.user.id}/dump/${hash}.${upload.type.split("/")[1]}`;
      const { error: storageError } = await supabase.storage
        .from("network-media")
        .upload(path, upload, { upsert: false, contentType: upload.type });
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
      <DumpChatsSwitch />
      <SectionTitle title="DUMP." description="Tu día, sin filtro. Una fotografía. Un círculo." />
      <section className="dump-stories-section" aria-label="Historias del círculo">
        <div className="dump-stories-heading">
          <h2>HISTORIAS DEL CÍRCULO</h2>
          <span>FOTOS Y MOMENTOS DE HOY</span>
        </div>
        <MobileStories today={today} />
      </section>
      <section className="dump-friends-section" aria-label="Rachas con amigos">
        <div className="dump-friends-header">
          <div>
            <span className="eyebrow">
              <Flame size={13} /> RACHAS CON AMIGOS
            </span>
            <h2>Mantén viva la llama con tu círculo</h2>
          </div>
          <span className="dump-active-pill">
            <Flame size={13} /> {activeFriends} {activeFriends === 1 ? "ACTIVO" : "ACTIVOS"}
          </span>
        </div>
        <div className="dump-friends-strip">
          {data.ranking.map((r) => {
            const member = n.profiles.find((p) => p.id === r.id);
            const hasToday = todayPhotos.some((p) => p.user_id === r.id);
            const isMe = r.id === n.user.id;
            const alreadyReminded = Boolean(reminded[r.id]);
            return (
              <div className={`dump-friend-card panel ${hasToday ? "is-done" : ""}`} key={r.id}>
                <div className="dump-friend-avatar-wrap">
                  <Avatar profile={member} size="normal" />
                  {r.current > 0 && (
                    <span className="dump-friend-streak-badge">
                      {r.current} <Flame size={10} fill="currentColor" />
                    </span>
                  )}
                </div>
                <b>@{r.username}</b>
                <span className="dump-friend-status">
                  {hasToday ? "¡Foto subida hoy!" : "¡Falta foto hoy!"}
                </span>
                {hasToday ? (
                  <span className="dump-friend-check" aria-label="Foto subida hoy">
                    <CheckCircle2 size={18} />
                  </span>
                ) : isMe ? (
                  <span className="dump-friend-you">TÚ</span>
                ) : (
                  <button
                    type="button"
                    className="dump-remind-btn"
                    disabled={alreadyReminded}
                    onClick={() => {
                      setReminded((prev) => ({ ...prev, [r.id]: true }));
                      void notifyMember({
                        userId: r.id,
                        actorId: n.user.id,
                        body: `@${meProfile?.username ?? "un amigo"} te recuerda subir tu DUMP. de hoy`,
                      });
                    }}
                  >
                    <BellRing size={11} /> {alreadyReminded ? "AVISADO" : "RECORDAR"}
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </section>

      <section className="dump-podium-card panel" aria-label="Podio de rachas">
        <div className="dump-podium-head">
          <Trophy size={22} />
          <div>
            <span className="eyebrow">COMPETICIÓN DEL CÍRCULO</span>
            <h3>PODIO DE RACHAS</h3>
          </div>
        </div>
        <div className="dump-podium-grid">
          {data.ranking.slice(0, 6).map((r) => (
            <div className="dump-podium-item" key={r.id}>
              <span className={`dump-medal rank-${r.rank}`}>{r.rank}</span>
              <span className="dump-podium-name">@{r.username}</span>
              <span className="dump-podium-days">
                {r.current} {r.current === 1 ? "día" : "días"}{" "}
                <Flame size={12} fill="currentColor" />
              </span>
            </div>
          ))}
        </div>
      </section>

      <section className="dump-group-card panel" aria-label="Racha del grupo">
        <div className="dump-group-top">
          <div
            className="dump-group-ring"
            style={{ "--ring-pct": `${groupProgress}%` } as React.CSSProperties}
          >
            <div className="dump-group-ring-inner">
              <Flame size={22} fill="currentColor" />
            </div>
          </div>
          <div className="dump-group-info">
            <span>Racha del Grupo:</span>
            <h3>{mine?.current ?? 0} DÍAS JUNTOS</h3>
            <div className="dump-group-avatars">
              {n.profiles.slice(0, 6).map((p) => (
                <Avatar key={p.id} profile={p} size="small" />
              ))}
            </div>
          </div>
        </div>
        <div className="dump-group-metrics">
          <span>
            <Flame size={13} /> Racha Actual: <b>{mine?.current ?? 0}</b>
          </span>
          <span>
            <Trophy size={13} /> Récord: <b>{bestRecord} días</b>
          </span>
          <span>
            <Camera size={13} />{" "}
            <b>
              {todayPhotos.length}/{n.profiles.length} hoy
            </b>
          </span>
        </div>
      </section>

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
                <Clock3 size={12} />{" "}
                {posted ? "Tu racha de hoy está asegurada" : "Sube la tuya antes de medianoche"}
              </span>
            </div>
          )}
          <div className="dump-upload-actions">
            <button
              type="button"
              className="primary-button dump-file"
              disabled={uploadBlocked}
              onClick={() => setCameraOpen(true)}
            >
              <Camera size={18} /> TOMAR FOTO
            </button>
            <label className={`primary-button dump-file ${uploadBlocked ? "is-disabled" : ""}`}>
              <ImagePlus size={18} />
              {busy
                ? "PUBLICANDO…"
                : posted
                  ? "FOTO DE HOY PUBLICADA"
                  : past || wrongDaySelected
                    ? "SOLO DISPONIBLE HOY"
                    : "ELEGIR FOTO DEL DÍA"}
              <input
                aria-label="Elegir foto del día"
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif,image/heic,image/heif"
                disabled={uploadBlocked}
                onChange={(e) => upload(e.target.files?.[0])}
              />
            </label>
          </div>
          {cameraOpen && (
            <CameraCapture
              onClose={() => setCameraOpen(false)}
              onCapture={(f) => {
                setCameraOpen(false);
                void upload(f);
              }}
            />
          )}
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
                      RACHA {r.current}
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
      {lightbox &&
        createPortal(
          <div
            className="modal-backdrop dump-lightbox-backdrop immersive-dump-viewer"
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
          </div>,
          document.body,
        )}
    </>
  );
}
