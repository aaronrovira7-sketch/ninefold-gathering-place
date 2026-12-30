import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import {
  ChevronLeft,
  Flower2,
  Heart,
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
  const name = "Pito";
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

type RoseRow = { id?: string; user_id: string; created_at: string };

const LOCAL_ROSES_KEY = "helvetica-pito-roses";

function readLocalRoses(): RoseRow[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(LOCAL_ROSES_KEY);
    return raw ? (JSON.parse(raw) as RoseRow[]) : [];
  } catch {
    return [];
  }
}

function writeLocalRoses(rows: RoseRow[]) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(LOCAL_ROSES_KEY, JSON.stringify(rows.slice(0, 500)));
  } catch {
    // Ignore storage errors
  }
}

function rosePosition(index: number) {
  const row = Math.floor(index / 7);
  const col = index % 7;
  const spread = 14 + col * 12 + ((index * 7) % 5) - 2;
  const lift = Math.min(68, row * 12 + ((index * 11) % 7));
  const rot = ((index * 29) % 44) - 22;
  return { left: `${Math.min(88, Math.max(8, spread))}%`, bottom: `${6 + lift}px`, rot };
}

function usePetRoses() {
  return useQuery({
    queryKey: ["pet-roses"],
    refetchInterval: 20_000,
    staleTime: 10_000,
    queryFn: async () => {
      const { data, error } = await (supabase as any)
        .from("pet_roses")
        .select("id,user_id,created_at")
        .order("created_at", { ascending: false })
        .limit(500);
      if (error) {
        return { rows: readLocalRoses(), synced: false };
      }
      return { rows: (data ?? []) as RoseRow[], synced: true };
    },
  });
}

function Tombstone({ roseCount }: { roseCount: number }) {
  const visible = Math.min(roseCount, 42);
  return (
    <div className="pet-grave-scene" role="img" aria-label={`Tumba de Pito con ${roseCount} rosas`}>
      <div className="pet-grave-moon" aria-hidden="true" />
      <div className="pet-tombstone">
        <span className="pet-tomb-cross" aria-hidden="true">✝</span>
        <b>R.I.P.</b>
        <strong>PITO</strong>
        <small>HELVETICA</small>
      </div>
      <div className="pet-rose-mound" aria-hidden="true">
        {Array.from({ length: visible }, (_, i) => {
          const pos = rosePosition(i);
          return (
            <span
              key={i}
              className="pet-rose-item"
              style={{
                left: pos.left,
                bottom: pos.bottom,
                transform: `translateX(-50%) rotate(${pos.rot}deg)`,
              }}
            >
              <Flower2 size={18} />
            </span>
          );
        })}
      </div>
      <div className="pet-grave-ground" aria-hidden="true" />
    </div>
  );
}

/** Tarjeta de tumba en /mascota: solo permite acumular rosas sobre la tumba. */
export function PetCard() {
  const n = useNetwork();
  const qcc = useQueryClient();
  const rosesQuery = usePetRoses();
  const [notice, setNotice] = useState("");
  const [justDropped, setJustDropped] = useState(false);

  const roses = rosesQuery.data?.rows ?? [];
  const synced = rosesQuery.data?.synced ?? false;
  const latestRose = roses[0];
  const latestBy = n.profiles.find((p) => p.id === latestRose?.user_id);

  const placeRose = useMutation({
    mutationFn: async () => {
      const nowIso = new Date().toISOString();
      const { error } = await (supabase as any)
        .from("pet_roses")
        .insert({ user_id: n.user.id });
      if (error) {
        const next: RoseRow[] = [
          { id: crypto.randomUUID(), user_id: n.user.id, created_at: nowIso },
          ...readLocalRoses(),
        ];
        writeLocalRoses(next);
        return { local: true, next };
      }
      return { local: false };
    },
    onSuccess: async (res) => {
      haptic([12, 24, 12]);
      setJustDropped(true);
      window.setTimeout(() => setJustDropped(false), 600);
      setNotice("Has dejado una rosa en la tumba de Pito.");
      if (res.local && res.next) {
        qcc.setQueryData(["pet-roses"], { rows: res.next, synced: false });
      } else {
        await qcc.invalidateQueries({ queryKey: ["pet-roses"] });
      }
    },
  });

  return (
    <section className="pet-screen pet-memorial" data-mood="dead">
      <div className="pet-top-row">
        <Link to="/home" className="pet-back" aria-label="Volver al inicio">
          <ChevronLeft size={22} />
        </Link>
        <span className="pet-title">
          <Flower2 size={16} aria-hidden="true" /> EN MEMORIA
        </span>
        <span className="pet-chip">
          <Flower2 size={13} aria-hidden="true" />{" "}
          <b>
            {roses.length} {roses.length === 1 ? "rosa" : "rosas"}
          </b>
        </span>
      </div>

      <div className={`pet-console pet-grave-console ${justDropped ? "is-rose-dropped" : ""}`}>
        <div className="pet-console-label">
          <span>HELVETICA MEMORIAL</span>
          <span>R.I.P. · PITO</span>
        </div>
        <Tombstone roseCount={roses.length} />
        <div className="pet-console-footer">
          <span>DESCANSA EN PAZ</span>
          <span>{roses.length} {roses.length === 1 ? "ROSA" : "ROSAS"}</span>
        </div>
      </div>

      <button
        type="button"
        className="pet-rose-btn"
        disabled={placeRose.isPending}
        onClick={() => placeRose.mutate()}
      >
        <Flower2 size={20} />
        <span>{placeRose.isPending ? "PONIENDO ROSA…" : "PONER UNA ROSA EN LA TUMBA"}</span>
      </button>

      {notice && (
        <p className="pet-msg" role="status">
          {notice}
        </p>
      )}

      {!synced && rosesQuery.isSuccess && (
        <p className="pet-hint">
          Guardado en este dispositivo. Crea la tabla <code>pet_roses</code> en Supabase para compartirlas con todo el círculo.
        </p>
      )}

      <div className="pet-care-log">
        <Heart size={16} aria-hidden="true" />
        <span>
          <b>ÚLTIMA ROSA</b>
          <small>
            {latestRose
              ? `${latestBy?.display_name || latestBy?.username || "Un miembro"} · ${ago(latestRose.created_at)}`
              : "Sé el primero en dejar una rosa."}
          </small>
        </span>
      </div>
    </section>
  );
}

/** Memorial compacto en la pantalla de inicio. */
export function PetHero() {
  const rosesQuery = usePetRoses();
  const count = rosesQuery.data?.rows.length ?? 0;
  return (
    <Link to="/mascota" className="pet-hero pet-hero-dead" data-mood="dead">
      <div className="pet-hero-art">
        <div className="pet-hero-tomb" aria-hidden="true">
          <span>✝</span>
          <b>R.I.P.</b>
        </div>
      </div>
      <div className="pet-hero-info">
        <small>EN MEMORIA · PITO</small>
        <b>Descansa en paz</b>
        <small>
          {count} {count === 1 ? "rosa" : "rosas"} · toca para dejar una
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
