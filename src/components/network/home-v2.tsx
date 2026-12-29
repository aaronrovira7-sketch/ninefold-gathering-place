import "./home-v2.css";
import { useEffect, useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, Bell, Camera, Check, Flame, Search, Users } from "lucide-react";
import { dumpQuery, madridDay } from "@/lib/dump";
import { Avatar, Empty, useNetwork } from "./shell";
import { Composer, PostCard } from "./wall";
import { MobileStories, useToday } from "./mobile-home";
import { VinylWidget } from "./vinyl-widget";
import { CircleMission } from "./circle-mission";
import { UpcomingCard } from "./upcoming-card";
import { VacationCountdown } from "./vacation-countdown";
import { DumpPreview } from "./dump";

/** Número que sube animado hasta su valor. */
function CountUp({ value }: { value: number }) {
  const [v, setV] = useState(0);
  useEffect(() => {
    let raf = 0;
    const t0 = performance.now();
    const tick = (t: number) => {
      const k = Math.min(1, (t - t0) / 800);
      setV(Math.round(value * (1 - Math.pow(1 - k, 3))));
      if (k < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value]);
  return <>{v}</>;
}

function madridHour() {
  return Number(
    new Intl.DateTimeFormat("es-ES", {
      timeZone: "Europe/Madrid",
      hour: "2-digit",
      hour12: false,
    }).format(new Date()),
  );
}

function greeting() {
  const h = madridHour();
  if (h < 6) return "Madrugada";
  if (h < 13) return "Buenos días";
  if (h < 21) return "Buenas tardes";
  return "Buenas noches";
}

/** Racha: anillo que se llena hasta el siguiente múltiplo de 7. */
function StreakRing({ value }: { value: number }) {
  const step = value % 7 === 0 && value > 0 ? 7 : value % 7;
  const pct = value === 0 ? 0 : step / 7;
  const r = 26;
  const c = 2 * Math.PI * r;
  return (
    <Link to="/dump" className="hv-streak" aria-label={`Racha de ${value} días`}>
      <svg viewBox="0 0 64 64" aria-hidden="true">
        <circle className="hv-ring-bg" cx="32" cy="32" r={r} />
        <circle
          className="hv-ring-fg"
          cx="32"
          cy="32"
          r={r}
          style={{ strokeDasharray: c, ["--hv-off" as string]: c * (1 - pct) }}
        />
      </svg>
      <span className="hv-streak-n">
        <Flame size={13} fill="currentColor" />
        <b>
          <CountUp value={value} />
        </b>
      </span>
    </Link>
  );
}

export function HomeV2() {
  const network = useNetwork();
  const today = useToday();
  const me = network.profiles.find((p) => p.id === network.user.id);
  const streak = network.streaks[network.user.id] ?? 0;
  const unread = network.notifications.filter((x) => !x.read).length;
  const posts = useMemo(
    () => network.posts.filter((p) => p.category !== "CONFESSIONS"),
    [network.posts],
  );

  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => window.clearInterval(id);
  }, []);
  const online = network.profiles.filter(
    (p) => p.last_seen && now - new Date(p.last_seen).getTime() < 130_000,
  );

  const day = madridDay();
  const { data: dumps } = useQuery(dumpQuery(day.slice(0, 7)));
  const todayDumps = (dumps?.photos ?? []).filter((p) => p.day === day);
  const iPosted = todayDumps.some((p) => p.user_id === network.user.id);
  const total = network.profiles.length || 1;
  const pctDump = Math.round((todayDumps.length / total) * 100);
  const postsToday = posts.filter((p) => madridDay(new Date(p.created_at)) === day).length;

  const openSearch = () =>
    window.dispatchEvent(new KeyboardEvent("keydown", { key: "k", metaKey: true, bubbles: true }));

  const ticker = [
    "HELVETICA ®",
    `${online.length} EN LÍNEA`,
    `${todayDumps.length}/${total} DUMPS HOY`,
    `${postsToday} PUBLICACIONES HOY`,
    `RACHA ${streak}`,
    "SOLO PARA NOSOTROS",
  ];

  return (
    <div className="hv">
      <header className="hv-top hv-rise" style={{ ["--i" as string]: 0 }}>
        <StreakRing value={streak} />
        <div className="hv-hello">
          <span>{greeting()}</span>
          <h1>{me?.display_name || me?.username || "tú"}</h1>
        </div>
        <button type="button" className="hv-icon" aria-label="Buscar" onClick={openSearch}>
          <Search size={20} />
        </button>
        <Link to="/notifications" className="hv-icon" aria-label="Notificaciones">
          <Bell size={20} />
          {unread > 0 && <i className="hv-dot" />}
        </Link>
      </header>

      <div className="hv-ticker hv-rise" style={{ ["--i" as string]: 1 }} aria-hidden="true">
        <div className="hv-ticker-track">
          {[0, 1].map((k) => (
            <div key={k} className="hv-ticker-set">
              {ticker.map((t, i) => (
                <span key={`${k}-${i}`}>
                  {t}
                  <em>✦</em>
                </span>
              ))}
            </div>
          ))}
        </div>
      </div>

      <section
        className="hv-stories hv-rise"
        style={{ ["--i" as string]: 2 }}
        aria-label="Historias"
      >
        <div className="hv-label">
          <b>AHORA</b>
          <span>historias de 24 h</span>
        </div>
        <div className="aurora-stories">
          <MobileStories today={today} />
        </div>
      </section>

      <div className="hv-rail">
        <section
          className="hv-bento hv-rise"
          style={{ ["--i" as string]: 3 }}
          aria-label="Resumen de hoy"
        >
          <Link to="/dump" className="hv-tile hv-tile-dump">
            <span className="hv-tile-k">DUMP DE HOY</span>
            <strong>
              <CountUp value={todayDumps.length} />
              <small>/{total}</small>
            </strong>
            <span className="hv-bar">
              <i style={{ width: `${pctDump}%` }} />
            </span>
            <span className="hv-chip">
              {iPosted ? (
                <>
                  <Check size={14} /> Hecho
                </>
              ) : (
                <>
                  <Camera size={14} /> Sube el tuyo
                </>
              )}
            </span>
          </Link>
          <Link to="/members" className="hv-tile hv-tile-circle">
            <span className="hv-tile-k">EL CÍRCULO</span>
            <strong>
              <CountUp value={online.length} />
              <small> en línea</small>
            </strong>
            <span className="hv-stack">
              {online.slice(0, 5).map((p) => (
                <Avatar key={p.id} profile={p} size="small" />
              ))}
              {online.length === 0 && <Users size={22} />}
            </span>
          </Link>
          <div className="hv-tile hv-tile-music">
            <VinylWidget />
          </div>
        </section>

        <div className="hv-extras">
          <CircleMission />
          <UpcomingCard />
          <VacationCountdown name={me?.username ?? "tú"} />
          <DumpPreview />
        </div>
      </div>

      <section
        className="hv-compose hv-rise"
        style={{ ["--i" as string]: 4 }}
        aria-label="Publicar"
      >
        <Composer home />
      </section>

      <section className="hv-feed" aria-label="Publicaciones recientes">
        <div className="hv-label hv-label-feed">
          <b>LO ÚLTIMO</b>
          <Link to="/wall">
            Todo el muro <ArrowRight size={14} />
          </Link>
        </div>
        {posts.length > 0 ? (
          posts.slice(0, 10).map((post, i) => (
            <div
              key={post.id}
              className="hv-post hv-rise"
              style={{ ["--i" as string]: Math.min(i, 6) + 5 }}
            >
              <PostCard post={post} />
            </div>
          ))
        ) : (
          <Empty icon={Camera} title="Aquí empieza todo" detail="Comparte el primer momento." />
        )}
      </section>
    </div>
  );
}
