import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import {
  AlertTriangle,
  ChevronLeft,
  Crown,
  Drumstick,
  Wine,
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
import {
  ago,
  cooldownLeft,
  drunkLevel,
  DRINK_WAIT_MS,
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
import { PetPosters } from "./pet-room";

type CareRow = { user_id: string; kind: string; created_at: string };
type DrinkRow = { user_id: string; created_at: string };

/** Estado de la mascota y los últimos cuidados (null si falta la migración). */
export function usePet() {
  return useQuery({
    queryKey: ["pet"],
    refetchInterval: 15_000,
    staleTime: 8_000,
    queryFn: async () => {
      const [a, b, d] = await Promise.all([
        supabase.from("pet").select("*").eq("id", 1).maybeSingle(),
        supabase
          .from("pet_care")
          .select("user_id,kind,created_at")
          .order("created_at", { ascending: false })
          .limit(200),
        supabase
          .from("pet_drinks")
          .select("user_id,created_at")
          .order("created_at", { ascending: false })
          .limit(20),
      ]);
      if (a.error || !a.data) return null;
      return {
        pet: a.data as PetRow,
        care: (b.data ?? []) as CareRow[],
        drinks: (d.error ? [] : (d.data ?? [])) as DrinkRow[],
      };
    },
  });
}

export function Creature({
  mood,
  stage,
  progress = 0,
  drunk = 0,
}: {
  mood: Mood;
  stage: Stage;
  progress?: number;
  drunk?: number;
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
      viewBox="0 0 160 160"
      className="pet-svg"
      data-mood={mood}
      data-drunk={drunk}
      role="img"
      aria-label={MOOD_TEXT[mood]}
      shapeRendering="crispEdges"
    >
      <defs>
        <pattern id="pet-pixels" width="8" height="8" patternUnits="userSpaceOnUse">
          <path d="M8 0H0V8" fill="none" stroke="#111" strokeOpacity=".055" strokeWidth="1" />
        </pattern>
      </defs>
      <ellipse cx="80" cy="139" rx="39" ry="7" fill="#111" opacity=".18" />
      <g className="pet-body">
        {egg ? (
          <g>
            <path
              d="M80 24h16v8h12v8h8v16h8v48h-8v16h-8v8H52v-8H40v-16h-8V56h8V40h8v-8h16v-8z"
              fill="#f3f3f3"
              stroke="#252525"
              strokeWidth="4"
            />
            <path
              d="M80 32h16v8h12v8h8v16h8v40h-8v16h-8v8H52v-8H40v-16h-8V64h8V48h8v-8h16v-8z"
              fill="url(#pet-pixels)"
            />
            {cracks > 0 && (
              <path
                d="M66 54l8 10-6 8 12 10M102 62l-8 9 8 9"
                fill="none"
                stroke="#777"
                strokeWidth="3"
                strokeLinecap="square"
              />
            )}
          </g>
        ) : (
          <g>
            <path
              d="M48 43h16V31h12v12h8V31h12v12h16v12h8v12h8v40h-8v12h-8v8H48v-8H36v-12h-8V67h8V55h12z"
              fill="#f1f1f1"
              stroke="#242424"
              strokeWidth="4"
              strokeLinejoin="miter"
            />
            <path
              d="M48 43h16V31h12v12h8V31h12v12h16v12h8v12h8v40h-8v12h-8v8H48v-8H36v-12h-8V67h8V55h12z"
              fill="url(#pet-pixels)"
            />
            <path
              d="M44 111v12h12v8h48v-8h12v-12"
              fill="#c8c8c8"
              stroke="#242424"
              strokeWidth="3"
            />
            {stage !== "baby" && (
              <path
                d="M56 35h8v-8h8v8h-8v8h-8zM96 35h8v-8h8v8h-8v8h-8z"
                fill="#777"
                stroke="#242424"
                strokeWidth="2"
              />
            )}
            {mood === "fainted" ? (
              <g stroke="#242424" strokeWidth="4">
                <path d="M53 76l13 13m0-13L53 89m42-13l13 13m0-13L95 89" />
                <path d="M67 108h26" />
              </g>
            ) : (
              <g>
                {drunk > 0 ? (
                  <g className="pet-swirl" fill="none" stroke="#242424" strokeWidth="4">
                    <path d="M59 83h4v-8h-8v12h12V71H51v20h20" />
                    <path d="M101 83h4v-8h-8v12h12V71H93v20h20" />
                  </g>
                ) : mood === "hungry" || mood === "sick" ? (
                  <path d="M51 83h15m28 0h15" stroke="#242424" strokeWidth="4" />
                ) : (
                  <g fill="#242424">
                    <rect x="53" y="75" width="12" height="16" />
                    <rect x="95" y="75" width="12" height="16" />
                    <rect x="57" y="75" width="4" height="4" fill="#fff" />
                    <rect x="99" y="75" width="4" height="4" fill="#fff" />
                  </g>
                )}
                {drunk > 0 ? (
                  <path d="M64 106h8v-4h8v4h8v-4h8v4h8" fill="none" stroke="#333" strokeWidth="4" />
                ) : mood === "radiant" || mood === "happy" ? (
                  <path d="M66 101h8v4h12v-4h8v8H86v4H74v-4h-8z" fill="#333" />
                ) : (
                  <path d="M70 108h20" stroke="#333" strokeWidth="4" />
                )}
              </g>
            )}
            {(mood === "radiant" || mood === "happy" || drunk > 0) && (
              <g fill={drunk > 0 ? "#8a8a8a" : "#cfcfcf"}>
                <rect x="45" y="93" width="9" height="6" />
                <rect x="106" y="93" width="9" height="6" />
              </g>
            )}
            {drunk >= 2 && (
              <path d="M64 47l16-26 16 26z" fill="#2a2a2a" stroke="#f1f1f1" strokeWidth="3" />
            )}
            <path d="M132 111h8v-8h8v-8h-8v8h-8z" fill="#cfcfcf" stroke="#242424" strokeWidth="2" />
            <rect x="28" y="91" width="8" height="12" fill="#bdbdbd" />
            <rect x="124" y="91" width="8" height="12" fill="#bdbdbd" />
          </g>
        )}
      </g>
      <g className="pet-sparkles" fill="#333">
        <rect x="22" y="42" width="5" height="5" />
        <rect x="132" y="35" width="5" height="5" />
        <rect x="132" y="119" width="4" height="4" />
      </g>
    </svg>
  );
}

function daysLabel(hours: number) {
  const days = Math.floor(hours / 24);
  return `${days}D ${Math.floor(hours % 24)}H`;
}

/** Datos derivados de la mascota para PetCard y PetHero. */
function usePetView() {
  const n = useNetwork();
  const q = usePet();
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
  const name = "Arial";
  const drunk = stage === "egg" ? 0 : drunkLevel(q.data?.drinks ?? [], now);
  return { n, q, pet, now, energy, mood, aliveHours, stage, name, drunk };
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
  const { n, q, pet, now, energy, mood, aliveHours, stage, name, drunk } = usePetView();
  const { care, msg } = useCare();
  const qcc = useQueryClient();
  const [drinkMsg, setDrinkMsg] = useState("");
  const drink = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.rpc("drink_pet");
      if (error) throw new Error(error.message);
    },
    onSuccess: async () => {
      haptic([10, 30, 10]);
      setDrinkMsg("Hic… ¡la has emborrachado! 🍷");
      await qcc.invalidateQueries({ queryKey: ["pet"] });
    },
    onError: (e: Error) => setDrinkMsg(e.message),
  });
  const drinkWait = cooldownLeft(
    q.data?.drinks.find((d) => d.user_id === n.user.id)?.created_at,
    DRINK_WAIT_MS,
    now,
  );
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
        <div className="pet-console-label">
          <span>H. PET SYSTEM</span>
          <span>NO. 001 · LIVE</span>
        </div>
        <div className="pet-stage" onClick={() => haptic(8)}>
          <span className="pet-room-sign">
            {stage === "egg" ? "INCUBADORA" : "MI PEQUEÑO MUNDO"}
          </span>
          {stage !== "egg" && <PetPosters />}
          <Creature mood={mood} stage={stage} progress={hatch} drunk={drunk} />
          {(mood === "hungry" || mood === "sick") && !drunk && (
            <span className="pet-bubble">♡</span>
          )}
          {drunk > 0 && <span className="pet-hic">{drunk >= 3 ? "hic!! 🥴" : "hic! 🍷"}</span>}
          <span className="pet-room-floor" aria-hidden="true" />
        </div>
        <div className="pet-console-footer">
          <span>ESTADO: {MOOD_TEXT[mood].toUpperCase()}</span>
          <span>{daysLabel(aliveHours)}</span>
        </div>
      </div>
      <div className="pet-status-grid">
        <div className="pet-status-item">
          <span>♡</span>
          <small>VITALIDAD</small>
          <b>{Math.round(energy)}%</b>
          <div className="pet-status-track">
            <i style={{ width: `${energy}%` }} />
          </div>
        </div>
        <div className="pet-status-item">
          <span>◷</span>
          <small>EDAD</small>
          <b>
            {days} {days === 1 ? "DÍA" : "DÍAS"}
          </b>
          <div className="pet-status-track">
            <i style={{ width: `${Math.min(100, (aliveHours / 480) * 100)}%` }} />
          </div>
        </div>
      </div>
      <p className="pet-hint">
        {stage === "egg"
          ? `${hatch >= 75 ? "Falta poco para eclosionar" : "Sigue incubando"} · ${hatch}% incubado`
          : pet.best_hours > 0
            ? `Récord de vida: ${Math.floor(Number(pet.best_hours) / 24)} días`
            : "Que no baje de 0, es cosa de todos"}
      </p>
      <div className="pet-actions-heading">
        <span>QUÉ HACEMOS HOY</span>
        <small>ELIGE UNA ACCIÓN</small>
      </div>
      <div className="pet-grid">
        {btn("feed", "COMER", "Nutrición +20", Drumstick, "green")}
        {btn("play", "JUGAR", "Diversión +6", Gamepad2, "blue")}
        {btn("warm", "CUIDAR", "Calor vital +10", HeartHandshake, "orange")}
        {stage !== "egg" && (
          <button
            type="button"
            className="pet-act"
            data-tone="wine"
            disabled={drinkWait > 0 || drink.isPending || mood === "fainted"}
            onClick={() => drink.mutate()}
          >
            <span className="pet-act-icon">
              <Wine size={22} />
            </span>
            <span className="pet-act-text">
              <b>BEBER</b>
              <small>{drinkWait > 0 ? `en ${fmtWait(drinkWait)}` : "Emborracharla"}</small>
            </span>
          </button>
        )}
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
      {(drinkMsg || msg) && <p className="pet-msg">{drinkMsg || msg}</p>}
      <div className="pet-care-log">
        <span className="pet-care-dot" />
        <span>
          <b>DIARIO DE CUIDADOS</b>
          <small>
            {last
              ? `Última visita: ${lastBy?.display_name || lastBy?.username || "alguien"} · ${ago(last.created_at, now)}`
              : "Todavía no ha recibido cuidados"}
          </small>
        </span>
      </div>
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
