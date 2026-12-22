import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import {
  AlertTriangle,
  ChevronLeft,
  Crown,
  Drumstick,
  Flame,
  Gamepad2,
  Heart,
  HeartHandshake,
  PawPrint,
  Sparkles,
  Store,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { haptic } from "@/lib/motion";
import { mascotClosed, mascotLeft } from "@/lib/mascot";
import {
  ago,
  cooldownLeft,
  energyNow,
  fmtWait,
  FEED_WAIT_MS,
  hatchPercent,
  WARM_WAIT_MS,
  MOOD_TEXT,
  moodOf,
  PLAY_WAIT_MS,
  stageOf,
  STAGE_TEXT,
  type Mood,
  type PetRow,
  type Stage,
} from "@/lib/pet";
import { Avatar, useNetwork } from "./shell";

type CareRow = { user_id: string; kind: string; created_at: string };

/** Estado de la mascota y los últimos cuidados (null si falta la migración). */
export function usePet() {
  return useQuery({
    queryKey: ["pet"],
    refetchInterval: 15_000,
    staleTime: 8_000,
    queryFn: async () => {
      const [a, b] = await Promise.all([
        supabase.from("pet").select("*").eq("id", 1).maybeSingle(),
        supabase
          .from("pet_care")
          .select("user_id,kind,created_at")
          .order("created_at", { ascending: false })
          .limit(200),
      ]);
      if (a.error || !a.data) return null;
      return { pet: a.data as PetRow, care: (b.data ?? []) as CareRow[] };
    },
  });
}

/** Nombre ganador de las elecciones (solo cuando han cerrado). */
function useMascotName() {
  const closed = mascotClosed();
  return useQuery({
    queryKey: ["mascot-winner"],
    enabled: closed,
    staleTime: 60_000,
    queryFn: async () => {
      const [a, b] = await Promise.all([
        supabase.from("mascot_names").select("id,name"),
        supabase.from("mascot_taps").select("name_id,total"),
      ]);
      if (a.error || b.error || !a.data.length) return null;
      const sum = new Map<string, number>();
      for (const t of b.data) sum.set(t.name_id, (sum.get(t.name_id) ?? 0) + t.total);
      return (
        [...a.data].sort((x, y) => (sum.get(y.id) ?? 0) - (sum.get(x.id) ?? 0))[0]?.name ?? null
      );
    },
  });
}

export function Creature({
  mood,
  stage,
  progress = 0,
}: {
  mood: Mood;
  stage: Stage;
  progress?: number;
}) {
  const fill: Record<Mood, string> = {
    radiant: "#f4f4f4",
    happy: "#d8d8d8",
    hungry: "#a7a7a7",
    sick: "#777777",
    fainted: "#444444",
  };
  const aura: Record<Mood, string> = {
    radiant: "#ffffff",
    happy: "#d7d7d7",
    hungry: "#a5a5a5",
    sick: "#777777",
    fainted: "#555555",
  };
  const body = fill[mood];
  const egg = stage === "egg";
  const cracks = Math.min(3, Math.floor(progress / 28));
  return (
    <svg
      viewBox="0 0 200 220"
      className="pet-svg"
      data-mood={mood}
      role="img"
      aria-label={MOOD_TEXT[mood]}
    >
      <defs>
        <radialGradient id="pet-aura" cx="50%" cy="50%" r="50%">
          <stop offset="0" stopColor={aura[mood]} stopOpacity="0.55" />
          <stop offset="1" stopColor={aura[mood]} stopOpacity="0" />
        </radialGradient>
        <linearGradient id="pet-egg" x1="0.2" y1="0" x2="0.8" y2="1">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="0.5" stopColor="#d8ecff" />
          <stop offset="1" stopColor="#9fb7e8" />
        </linearGradient>
        <radialGradient id="pet-shine" cx="35%" cy="30%" r="40%">
          <stop offset="0" stopColor="#fff" stopOpacity="0.9" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle className="pet-aura" cx="100" cy="106" r="92" fill="url(#pet-aura)" />
      <ellipse
        className="pet-orbit"
        cx="100"
        cy="112"
        rx="92"
        ry="26"
        fill="none"
        stroke={aura[mood]}
        strokeOpacity="0.7"
        strokeWidth="2"
        strokeDasharray="4 10"
      />
      <ellipse
        className="pet-orbit pet-orbit-2"
        cx="100"
        cy="112"
        rx="78"
        ry="20"
        fill="none"
        stroke="#fff"
        strokeOpacity="0.35"
        strokeWidth="1.5"
        strokeDasharray="2 12"
      />
      <g className="pet-sparkles" fill="#fff">
        <circle cx="28" cy="60" r="2.5" />
        <circle cx="172" cy="48" r="2" />
        <circle cx="160" cy="132" r="2.5" />
        <circle cx="38" cy="134" r="1.8" />
      </g>
      <ellipse cx="100" cy="196" rx="58" ry="10" fill="rgb(0 0 0 / 0.3)" />
      <g stroke="#777777" strokeWidth="5" strokeLinecap="round" fill="none" opacity="0.9">
        <path d="M44 182c20 16 92 16 112 0M40 172c22 14 98 14 120 0M52 190c18 8 78 8 96 0" />
        <path d="M60 176c-10-6-14-14-8-18M140 176c10-6 14-14 8-18" />
      </g>
      <g className="pet-body">
        {egg ? (
          <>
            <path
              d="M100 22c42 0 66 56 66 100 0 36-28 62-66 62s-66-26-66-62c0-44 24-100 66-100z"
              fill="url(#pet-egg)"
              stroke={aura[mood]}
              strokeWidth="2.5"
              strokeOpacity="0.8"
            />
            <path
              d="M100 22c42 0 66 56 66 100 0 36-28 62-66 62s-66-26-66-62c0-44 24-100 66-100z"
              fill="url(#pet-shine)"
            />
            <g
              className="pet-cracks"
              stroke={aura[mood]}
              strokeWidth="3"
              strokeLinecap="round"
              strokeLinejoin="round"
              fill="none"
            >
              {cracks >= 1 && <path d="M78 64l12 14-10 10 14 12" />}
              {cracks >= 2 && <path d="M126 80l-12 12 12 10-10 14M104 54l6 14" />}
              {cracks >= 3 && <path d="M60 112l16-8 10 16 14-12 12 16 16-12 14 10" />}
            </g>
            <circle cx="76" cy="52" r="3" fill="#fff" opacity="0.9" />
          </>
        ) : (
          <>
            <ellipse
              cx="100"
              cy="116"
              rx="68"
              ry="62"
              fill={body}
              stroke="rgb(0 0 0 / 0.2)"
              strokeWidth="3"
            />
            <ellipse cx="100" cy="116" rx="68" ry="62" fill="url(#pet-shine)" />
            {stage !== "baby" && (
              <path
                d="M72 62c-10-18-4-32 6-36M128 62c10-18 4-32-6-36"
                stroke={body}
                strokeWidth="7"
                strokeLinecap="round"
                fill="none"
              />
            )}
            {(stage === "adult" || stage === "legend") && (
              <path
                d="M66 66l14-8 20 8 20-8 14 8-8 10H74z"
                fill="#ef6f6c"
                stroke="rgb(0 0 0 / 0.2)"
                strokeWidth="2"
              />
            )}
            {stage === "legend" && (
              <path
                d="M64 50l10-20 14 12 12-18 12 18 14-12 10 20z"
                fill="#ffd700"
                stroke="#b8860b"
                strokeWidth="2"
              />
            )}
            {mood === "fainted" ? (
              <>
                <path
                  d="M62 106l18 18M80 106l-18 18M120 106l18 18M138 106l-18 18"
                  stroke="#222"
                  strokeWidth="5"
                  strokeLinecap="round"
                />
                <path d="M82 150h36" stroke="#222" strokeWidth="5" strokeLinecap="round" />
              </>
            ) : (
              <>
                {mood === "sick" || mood === "hungry" ? (
                  <path
                    d="M60 114q12-10 24 0M116 114q12-10 24 0"
                    stroke="#222"
                    strokeWidth="5"
                    strokeLinecap="round"
                    fill="none"
                  />
                ) : (
                  <>
                    <circle cx="74" cy="112" r="11" fill="#222" />
                    <circle cx="126" cy="112" r="11" fill="#222" />
                    <circle cx="78" cy="107" r="4" fill="#fff" />
                    <circle cx="130" cy="107" r="4" fill="#fff" />
                  </>
                )}
                {mood === "radiant" && (
                  <path
                    d="M78 140q22 24 44 0z"
                    fill="#7a1f2b"
                    stroke="#222"
                    strokeWidth="3"
                    strokeLinejoin="round"
                  />
                )}
                {mood === "happy" && (
                  <path
                    d="M78 140q22 16 44 0"
                    stroke="#222"
                    strokeWidth="5"
                    strokeLinecap="round"
                    fill="none"
                  />
                )}
                {mood === "hungry" && (
                  <ellipse
                    cx="100"
                    cy="148"
                    rx="11"
                    ry="8"
                    fill="#7a1f2b"
                    stroke="#222"
                    strokeWidth="3"
                  />
                )}
                {mood === "sick" && (
                  <path
                    d="M80 152q20-14 40 0"
                    stroke="#222"
                    strokeWidth="5"
                    strokeLinecap="round"
                    fill="none"
                  />
                )}
                {(mood === "radiant" || mood === "happy") && (
                  <>
                    <circle cx="54" cy="134" r="8" fill="#ff8fa3" opacity="0.6" />
                    <circle cx="146" cy="134" r="8" fill="#ff8fa3" opacity="0.6" />
                  </>
                )}
              </>
            )}
          </>
        )}
      </g>
    </svg>
  );
}

function daysLabel(hours: number) { const days = Math.floor(hours / 24); return `${days}D ${Math.floor(hours % 24)}H`; }

/** Datos derivados de la mascota para PetCard y PetHero. */
function usePetView() {
  const n = useNetwork();
  const q = usePet();
  const winner = useMascotName();
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  const pet = q.data?.pet;
  const energy = pet ? energyNow(pet, now) : 0;
  const mood = moodOf(energy);
  const aliveHours =
    pet && mood !== "fainted" ? (now - new Date(pet.alive_since).getTime()) / 3_600_000 : 0;
  const stage = stageOf(aliveHours);
  const name = winner.data ?? (mascotClosed(now) ? "Mascota" : "Sin nombre");
  return { n, q, pet, now, energy, mood, aliveHours, stage, name };
}

type Kind = "feed" | "play" | "warm";
const DONE: Record<Kind, string> = {
  feed: "¡Ñam! Le has dado de comer.",
  play: "¡Ha jugado contigo!",
  warm: "Le has dado calor. Se siente querida.",
};

function useCare() {
  const qc = useQueryClient();
  const [msg, setMsg] = useState("");
  const m = useMutation({
    mutationFn: async (kind: Kind) => {
      const { error } = await supabase.rpc("care_pet", { p_kind: kind });
      if (error) throw new Error(error.message);
      return kind;
    },
    onSuccess: async (kind) => {
      haptic(kind === "feed" ? [15, 40, 15] : 12);
      setMsg(DONE[kind]);
      await qc.invalidateQueries({ queryKey: ["pet"] });
    },
    onError: (e: Error) => setMsg(e.message),
  });
  return { care: m, msg };
}

/** Pantalla completa e inmersiva de la mascota. */
export function PetCard() {
  const { n, q, pet, now, energy, mood, aliveHours, stage, name } = usePetView();
  const { care, msg } = useCare();
  const data = q.data;
  const streak = n.streaks[n.user.id] ?? 0;
  const mine = (data?.care ?? []).filter((c) => c.user_id === n.user.id);
  const lastOf = (k: string) => mine.find((c) => c.kind === k)?.created_at;
  const left = {
    feed: cooldownLeft(lastOf("feed"), FEED_WAIT_MS, now),
    play: cooldownLeft(lastOf("play"), PLAY_WAIT_MS, now),
    warm: cooldownLeft(lastOf("warm"), WARM_WAIT_MS, now),
  };
  const last = data?.care[0];
  const lastBy = n.profiles.find((p) => p.id === last?.user_id);
  const month = new Date(now).toISOString().slice(0, 7);
  const tally = new Map<string, number>();
  for (const c of data?.care ?? [])
    if (c.created_at.slice(0, 7) === month) tally.set(c.user_id, (tally.get(c.user_id) ?? 0) + 1);
  const top = [...tally.entries()].sort((a, b) => b[1] - a[1]).slice(0, 4);
  const cycle = mascotLeft(now);
  const hatch = hatchPercent(aliveHours);

  if (q.isSuccess && !pet)
    return (
      <section className="pet panel">
        <p className="form-error" role="alert">
          La mascota viva aún no está activada en la base de datos.
        </p>
      </section>
    );
  if (!pet) return null;

  const days = Math.floor(aliveHours / 24);
  const btn = (kind: Kind, label: string, sub: string, Icon: typeof Drumstick, tone: string) => {
    const wait = left[kind];
    return (
      <button
        type="button"
        className="pet-act"
        data-tone={tone}
        disabled={wait > 0 || care.isPending || (kind !== "feed" && mood === "fainted")}
        onClick={() => care.mutate(kind)}
      >
        <span className="pet-act-icon">
          <Icon size={22} />
        </span>
        <span className="pet-act-text">
          <b>{label}</b>
          <small>{wait > 0 ? `en ${fmtWait(wait)}` : sub}</small>
        </span>
      </button>
    );
  };

  return (
    <section className="pet-screen" data-mood={mood} data-stage={stage}>
      <div className="pet-top-row">
        <Link to="/home" className="pet-back" aria-label="Volver al inicio">
          <ChevronLeft size={22} />
        </Link>
        <span className="pet-title">
          <PawPrint size={16} aria-hidden="true" /> MASCOTA
        </span>
        <span className="pet-chip">
          <Flame size={13} aria-hidden="true" /> Racha:{" "}
          <b>
            {streak} {streak === 1 ? "día" : "días"}
          </b>
        </span>
        <span className="pet-chip gold">
          {MOOD_TEXT[mood].replace(", ¡ayudadla!", "")} <Sparkles size={12} aria-hidden="true" />
        </span>
      </div>
      <div className="pet-info-row">
        <div>
          <span className="pet-chip soft">
            {STAGE_TEXT[stage].toUpperCase()} · {days} {days === 1 ? "DÍA" : "DÍAS"} DE VIDA
          </span>
          <span className="pet-chip soft">{name}</span>
        </div>
        {stage === "egg" && (
          <span className="pet-state">
            <small>ESTADO</small>
            <b>INCUBACIÓN</b>
          </span>
        )}
      </div>
      <div className="pet-console">
        <div className="pet-console-label"><span>H. PET SYSTEM</span><span>NO. 001 · LIVE</span></div>
        <div className="pet-stage" onClick={() => haptic(8)}>
          <span className="pet-room-sign">{stage === "egg" ? "INCUBADORA" : "MI PEQUEÑO MUNDO"}</span>
          <Creature mood={mood} stage={stage} progress={hatch} />
          {(mood === "hungry" || mood === "sick") && <span className="pet-bubble">♡</span>}
          <span className="pet-room-floor" aria-hidden="true" />
        </div>
        <div className="pet-console-footer"><span>ESTADO: {MOOD_TEXT[mood].toUpperCase()}</span><span>{daysLabel(aliveHours)}</span></div>
      </div>
      <div className="pet-status-grid">
        <div className="pet-status-item"><span>♡</span><small>VITALIDAD</small><b>{Math.round(energy)}%</b><div className="pet-status-track"><i style={{ width: `${energy}%` }} /></div></div>
        <div className="pet-status-item"><span>◷</span><small>EDAD</small><b>{days} {days === 1 ? "DÍA" : "DÍAS"}</b><div className="pet-status-track"><i style={{ width: `${Math.min(100, (aliveHours / 480) * 100)}%` }} /></div></div>
      </div>
      <p className="pet-hint">
        {stage === "egg"
          ? `${hatch >= 75 ? "Falta poco para eclosionar" : "Sigue incubando"} · ${hatch}% incubado`
          : pet.best_hours > 0
            ? `Récord de vida: ${Math.floor(Number(pet.best_hours) / 24)} días`
            : "Que no baje de 0, es cosa de todos"}
      </p>
      <div className="pet-actions-heading"><span>QUÉ HACEMOS HOY</span><small>ELIGE UNA ACCIÓN</small></div>
      <div className="pet-grid">
        {btn("feed", "COMER", "Nutrición +20", Drumstick, "green")}
        {btn("play", "JUGAR", "Diversión +6", Gamepad2, "blue")}
        {btn("warm", "CUIDAR", "Calor vital +10", HeartHandshake, "orange")}
        <Link to="/tienda" className="pet-act" data-tone="purple">
          <span className="pet-act-icon">
            <Store size={22} />
          </span>
          <span className="pet-act-text">
            <b>TIENDA</b>
            <small>Funciones por racha</small>
          </span>
        </Link>
      </div>
      {msg && <p className="pet-msg">{msg}</p>}
      <div className="pet-care-log"><span className="pet-care-dot" /><span><b>DIARIO DE CUIDADOS</b><small>{last ? `Última visita: ${lastBy?.display_name || lastBy?.username || "alguien"} · ${ago(last.created_at, now)}` : "Todavía no ha recibido cuidados"}</small></span></div>
      <div className="pet-pair">
        <div className="pet-mini">
          <Heart size={16} aria-hidden="true" />
          <span>
            Último cuidado
            <b>
              {last
                ? `${lastBy?.display_name || lastBy?.username || "alguien"} ${ago(last.created_at, now)}`
                : "nadie todavía"}
            </b>
          </span>
          {lastBy && <Avatar profile={lastBy} size="small" />}
        </div>
        <div className="pet-mini warn">
          <AlertTriangle size={16} aria-hidden="true" />
          <span>Si baja a 0% se desmaya y se pierde la racha. ¡Es cosa de todos!</span>
        </div>
      </div>
      {top.length > 0 && (
        <div className="pet-rank">
          <h3>RANKING DE CUIDADOS</h3>
          <ol>
            {top.map(([id, c], i) => {
              const p = n.profiles.find((x) => x.id === id);
              return (
                <li key={id} data-first={i === 0 || undefined}>
                  {i === 0 && <Crown size={16} className="pet-crown" aria-hidden="true" />}
                  <Avatar profile={p} size="medium" />
                  <b>{p?.display_name || p?.username}</b>
                  <small>{c} cuidados este mes</small>
                </li>
              );
            })}
          </ol>
        </div>
      )}
      {!mascotClosed(now) && (
        <p className="pet-cycle">
          Cierre de elecciones del nombre: 22 de diciembre · 23:59 (restan {cycle.d}d{" "}
          {String(cycle.h).padStart(2, "0")}:{String(cycle.m).padStart(2, "0")}:
          {String(cycle.s).padStart(2, "0")})
        </p>
      )}
    </section>
  );
}

/** El huevo en la pantalla de inicio. */
export function PetHero() {
  const { pet, energy, mood, aliveHours, stage, name } = usePetView();
  if (!pet) return null;
  const hatch = hatchPercent(aliveHours);
  return (
    <Link to="/mascota" className="pet-hero" data-mood={mood} data-stage={stage}>
      <div className="pet-hero-art">
        <Creature mood={mood} stage={stage} progress={hatch} />
      </div>
      <div className="pet-hero-info">
        <small>
          {STAGE_TEXT[stage].toUpperCase()} · {name}
        </small>
        <b>{MOOD_TEXT[mood]}</b>
        <div className="pet-vital small" aria-label={`Vitalidad ${Math.round(energy)}%`}>
          <i style={{ width: `${energy}%` }} />
          <span>{Math.round(energy)}%</span>
        </div>
        <small>
          {stage === "egg" ? `${hatch}% incubado · toca para cuidarlo` : "Toca para cuidarla"}
        </small>
      </div>
    </Link>
  );
}

/** Página completa: en móvil ocupa toda la pantalla (por encima de la cabecera, debajo del dock). */
export function PetPage({ children }: { children?: React.ReactNode }) {
  const [mobile, setMobile] = useState(
    () => typeof window !== "undefined" && window.matchMedia("(max-width: 767px)").matches,
  );
  const [host, setHost] = useState<Element | null>(null);
  useEffect(() => {
    const mq = window.matchMedia("(max-width: 767px)");
    const on = () => setMobile(mq.matches);
    mq.addEventListener("change", on);
    setHost(document.querySelector(".network-app"));
    return () => mq.removeEventListener("change", on);
  }, []);
  const body = (
    <div className="pet-full">
      <PetCard />
      {children}
    </div>
  );
  return mobile && host ? createPortal(body, host) : body;
}
