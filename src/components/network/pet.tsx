import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import {
  AlertTriangle,
  ChevronLeft,
  Crown,
  Drumstick,
  Droplets,
  Dumbbell,
  Flame,
  Gamepad2,
  Heart,
  HeartHandshake,
  PawPrint,
  Pill,
  Moon,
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
  WASH_WAIT_MS,
  TRAIN_WAIT_MS,
  REST_WAIT_MS,
  MEDICINE_WAIT_MS,
  petStatsNow,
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
type DailyClaimRow = { day: string };

/** Estado de la mascota y los últimos cuidados (null si falta la migración). */
export function usePet() {
  return useQuery({
    queryKey: ["pet"],
    refetchInterval: 15_000,
    staleTime: 8_000,
    queryFn: async () => {
      const [a, b, c] = await Promise.all([
        supabase.from("pet").select("*").eq("id", 1).maybeSingle(),
        supabase
          .from("pet_care")
          .select("user_id,kind,created_at")
          .order("created_at", { ascending: false })
          .limit(200),
        supabase.from("pet_daily_claims").select("day").order("day", { ascending: false }).limit(10),
      ]);
      if (a.error || !a.data) return null;
      return { pet: a.data as PetRow, care: (b.data ?? []) as CareRow[], claims: (c.data ?? []) as DailyClaimRow[] };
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
    <svg viewBox="0 0 160 160" className="pet-svg" data-mood={mood} role="img" aria-label={MOOD_TEXT[mood]} shapeRendering="crispEdges">
      <defs>
        <pattern id="pet-pixels" width="8" height="8" patternUnits="userSpaceOnUse"><path d="M8 0H0V8" fill="none" stroke="#111" strokeOpacity=".055" strokeWidth="1"/></pattern>
      </defs>
      <ellipse cx="80" cy="139" rx="39" ry="7" fill="#111" opacity=".18"/>
      <g className="pet-body">
        {egg ? (
          <g>
            <path d="M80 24h16v8h12v8h8v16h8v48h-8v16h-8v8H52v-8H40v-16h-8V56h8V40h8v-8h16v-8z" fill="#f3f3f3" stroke="#252525" strokeWidth="4"/>
            <path d="M80 32h16v8h12v8h8v16h8v40h-8v16h-8v8H52v-8H40v-16h-8V64h8V48h8v-8h16v-8z" fill="url(#pet-pixels)"/>
            {cracks>0&&<path d="M66 54l8 10-6 8 12 10M102 62l-8 9 8 9" fill="none" stroke="#777" strokeWidth="3" strokeLinecap="square"/>}
          </g>
        ) : (
          <g>
            <path d="M48 43h16V31h12v12h8V31h12v12h16v12h8v12h8v40h-8v12h-8v8H48v-8H36v-12h-8V67h8V55h12z" fill="#f1f1f1" stroke="#242424" strokeWidth="4" strokeLinejoin="miter"/>
            <path d="M48 43h16V31h12v12h8V31h12v12h16v12h8v12h8v40h-8v12h-8v8H48v-8H36v-12h-8V67h8V55h12z" fill="url(#pet-pixels)"/>
            <path d="M44 111v12h12v8h48v-8h12v-12" fill="#c8c8c8" stroke="#242424" strokeWidth="3"/>
            {stage!=="baby"&&<path d="M56 35h8v-8h8v8h-8v8h-8zM96 35h8v-8h8v8h-8v8h-8z" fill="#777" stroke="#242424" strokeWidth="2"/>}
            {mood==="fainted" ? (
              <g stroke="#242424" strokeWidth="4"><path d="M53 76l13 13m0-13L53 89m42-13l13 13m0-13L95 89"/><path d="M67 108h26"/></g>
            ) : (
              <g>
                {mood==="hungry"||mood==="sick" ? <path d="M51 83h15m28 0h15" stroke="#242424" strokeWidth="4"/> : <g fill="#242424"><rect x="53" y="75" width="12" height="16"/><rect x="95" y="75" width="12" height="16"/><rect x="57" y="75" width="4" height="4" fill="#fff"/><rect x="99" y="75" width="4" height="4" fill="#fff"/></g>}
                {mood==="radiant"||mood==="happy" ? <path d="M66 101h8v4h12v-4h8v8H86v4H74v-4h-8z" fill="#333"/> : <path d="M70 108h20" stroke="#333" strokeWidth="4"/>}
              </g>
            )}
            <rect x="28" y="91" width="8" height="12" fill="#bdbdbd"/><rect x="124" y="91" width="8" height="12" fill="#bdbdbd"/>
          </g>
        )}
      </g>
      <g className="pet-sparkles" fill="#333"><rect x="22" y="42" width="5" height="5"/><rect x="132" y="35" width="5" height="5"/><rect x="132" y="119" width="4" height="4"/></g>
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
  const stats = pet ? petStatsNow(pet, now) : { hunger: 0, happiness: 0, cleanliness: 0, health: 0, xp: 0, level: 1, coins: 0 };
  const mood = moodOf(energy, stats);
  const aliveHours =
    pet && mood !== "fainted" ? (now - new Date(pet.alive_since).getTime()) / 3_600_000 : 0;
  const stage = stageOf(aliveHours);
  const name = winner.data ?? (mascotClosed(now) ? "Mascota" : "Sin nombre");
  return { n, q, pet, now, energy, mood, aliveHours, stage, name, stats };
}

type Kind = "feed" | "play" | "warm" | "wash" | "train" | "rest" | "medicine";
const DONE: Record<Kind, string> = {
  feed: "¡Ñam! Le has dado de comer.",
  play: "¡Ha jugado contigo!",
  warm: "Le has dado calor. Se siente querida.",
  wash: "Está limpia y reluciente.",
  train: "Entrenamiento completado. Ha ganado experiencia.",
  rest: "Ha descansado y recuperado energía.",
  medicine: "Tratamiento aplicado. Su salud ha mejorado.",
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
  const { n, q, pet, now, energy, mood, aliveHours, stage, name, stats } = usePetView();
  const { care, msg } = useCare();
  const [dailyMsg, setDailyMsg] = useState("");
  const dailyClaim = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.rpc("claim_pet_daily");
      if (error) throw new Error(error.message);
    },
    onSuccess: async () => {
      setDailyMsg("Recompensa añadida: +25 monedas y +25 XP.");
      await q.refetch();
    },
    onError: (e: Error) => setDailyMsg(e.message),
  });
  const data = q.data;
  const streak = n.streaks[n.user.id] ?? 0;
  const mine = (data?.care ?? []).filter((c) => c.user_id === n.user.id);
  const lastOf = (k: string) => mine.find((c) => c.kind === k)?.created_at;
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Madrid" }).format(new Date(now));
  const dailyKinds = new Set(mine.filter((c) => new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Madrid" }).format(new Date(c.created_at)) === today).map((c) => c.kind)).size;
  const dailyClaimed = (data?.claims ?? []).some((c) => c.day === today);
  const left = {
    feed: cooldownLeft(lastOf("feed"), FEED_WAIT_MS, now),
    play: cooldownLeft(lastOf("play"), PLAY_WAIT_MS, now),
    warm: cooldownLeft(lastOf("warm"), WARM_WAIT_MS, now),
    wash: cooldownLeft(lastOf("wash"), WASH_WAIT_MS, now),
    train: cooldownLeft(lastOf("train"), TRAIN_WAIT_MS, now),
    rest: cooldownLeft(lastOf("rest"), REST_WAIT_MS, now),
    medicine: cooldownLeft(lastOf("medicine"), MEDICINE_WAIT_MS, now),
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
        disabled={wait > 0 || care.isPending || (kind !== "feed" && kind !== "medicine" && kind !== "rest" && mood === "fainted") || (kind === "medicine" && stats.health > 92)}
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
        <span className="pet-chip">◈ {stats.coins} MONEDAS</span>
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
      <div className="pet-status-grid pet-needs-grid">
        {([["VITALIDAD", energy, "♡"], ["HAMBRE", stats.hunger, "◒"], ["ÁNIMO", stats.happiness, "✳"], ["HIGIENE", stats.cleanliness, "◇"], ["SALUD", stats.health, "+" ]] as const).map(([label, value, symbol]) => (
          <div className="pet-status-item" key={label} data-low={value < 25 || undefined}>
            <span>{symbol}</span><small>{label}</small><b>{Math.round(value)}%</b>
            <div className="pet-status-track"><i style={{ width: `${value}%` }} /></div>
          </div>
        ))}
      </div>
      <div className="pet-level-row">
        <div><small>NIVEL</small><b>{stats.level}</b></div>
        <div className="pet-xp-track"><i style={{ width: `${stats.xp % 100}%` }} /></div>
        <small>{stats.xp % 100}/100 XP</small>
      </div>
      <div className="pet-daily-quest">
        <div className="pet-daily-copy"><small>MISIÓN DIARIA</small><b>Cuídala de 3 formas distintas</b><span>Recompensa: 25 monedas + 25 XP</span></div>
        <div className="pet-daily-progress"><b>{Math.min(3, dailyKinds)}/3</b><div><i style={{ width: `${Math.min(100, dailyKinds / 3 * 100)}%` }} /></div></div>
        <button type="button" disabled={dailyClaimed || dailyKinds < 3 || dailyClaim.isPending} onClick={() => dailyClaim.mutate()}>{dailyClaimed ? "RECOMPENSA COBRADA" : dailyKinds >= 3 ? "COBRAR RECOMPENSA" : "MISIÓN EN CURSO"}</button>
        {dailyMsg && <small className="pet-daily-message">{dailyMsg}</small>}
      </div>
      <p className="pet-hint">
        {stage === "egg"
          ? `${hatch >= 75 ? "Falta poco para eclosionar" : "Sigue incubando"} · ${hatch}% incubado`
          : pet.best_hours > 0
            ? `Récord de vida: ${Math.floor(Number(pet.best_hours) / 24)} días`
            : "Que no baje de 0, es cosa de todos"}
      </p>
      <div className="pet-actions-heading"><span>ACCIONES Y RUTINAS</span><small>GESTIONA SUS NECESIDADES</small></div>
      <div className="pet-grid">
        {btn("feed", "ALIMENTAR", "Hambre +34 · 4 h", Drumstick, "green")}
        {btn("play", "JUGAR", "Ánimo +24 · 2 h", Gamepad2, "blue")}
        {btn("wash", "BAÑAR", "Higiene +38 · 3 h", Droplets, "blue")}
        {btn("train", "ENTRENAR", "18 XP · 8 h", Dumbbell, "orange")}
        {btn("rest", "DORMIR", "Energía +28 · 4 h", Moon, "purple")}
        {btn("medicine", "MEDICINA", "Salud +28 · 12 h", Pill, "orange")}
        {btn("warm", "MIMAR", "Ánimo +12 · 3 h", HeartHandshake, "green")}
        <Link to="/tienda" className="pet-act" data-tone="purple">
          <span className="pet-act-icon"><Store size={22} /></span>
          <span className="pet-act-text"><b>TIENDA</b><small>Funciones por racha</small></span>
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

/** Página de mascota: flujo normal, sin portal ni capas fixed. */
export function PetPage({ children }: { children?: React.ReactNode }) {
  return (
    <main className="pet-page-layout">
      <PetCard />
      {children && <div className="pet-elections">{children}</div>}
    </main>
  );
}
