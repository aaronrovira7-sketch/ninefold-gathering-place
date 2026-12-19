import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Drumstick, Gamepad2, Heart } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { haptic } from "@/lib/motion";
import { mascotClosed } from "@/lib/mascot";
import {
  ago,
  cooldownLeft,
  energyNow,
  fmtWait,
  FEED_WAIT_MS,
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

function Creature({ mood, stage }: { mood: Mood; stage: Stage }) {
  const fill: Record<Mood, string> = {
    radiant: "#ffd166",
    happy: "#9be37a",
    hungry: "#7dd3fc",
    sick: "#b9b3d4",
    fainted: "#8a8f98",
  };
  const body = fill[mood];
  const egg = stage === "egg";
  return (
    <svg
      viewBox="0 0 160 170"
      className="pet-svg"
      data-mood={mood}
      role="img"
      aria-label={MOOD_TEXT[mood]}
    >
      <ellipse cx="80" cy="156" rx="46" ry="8" fill="rgb(0 0 0 / 0.25)" />
      <g className="pet-body">
        {egg ? (
          <path
            d="M80 18c34 0 52 46 52 82 0 30-22 50-52 50s-52-20-52-50c0-36 18-82 52-82z"
            fill="#f4efe2"
            stroke="#d9cfb8"
            strokeWidth="3"
          />
        ) : (
          <ellipse
            cx="80"
            cy="96"
            rx="58"
            ry="54"
            fill={body}
            stroke="rgb(0 0 0 / 0.18)"
            strokeWidth="3"
          />
        )}
        {egg && (
          <path
            d="M52 78l14 10 12-14 14 12 14-12 12 12"
            fill="none"
            stroke="#c9bd9f"
            strokeWidth="3"
            strokeLinecap="round"
          />
        )}
        {!egg && stage !== "baby" && (
          <path
            d="M60 46c-8-14-4-26 4-30M100 46c8-14 4-26-4-30"
            stroke={body}
            strokeWidth="6"
            strokeLinecap="round"
            fill="none"
          />
        )}
        {(stage === "adult" || stage === "legend") && (
          <path
            d="M52 52l12-6 16 6 16-6 12 6-6 8H58z"
            fill="#ef6f6c"
            stroke="rgb(0 0 0 / 0.2)"
            strokeWidth="2"
          />
        )}
        {stage === "legend" && (
          <path
            d="M52 40l8-16 12 10 8-14 8 14 12-10 8 16z"
            fill="#ffd700"
            stroke="#b8860b"
            strokeWidth="2"
          />
        )}
        {!egg && (
          <g>
            {mood === "fainted" ? (
              <>
                <path
                  d="M52 86l16 16M68 86L52 102M92 86l16 16M108 86L92 102"
                  stroke="#222"
                  strokeWidth="4"
                  strokeLinecap="round"
                />
                <path d="M66 126h28" stroke="#222" strokeWidth="4" strokeLinecap="round" />
              </>
            ) : (
              <>
                {mood === "sick" || mood === "hungry" ? (
                  <path
                    d="M50 96q10-8 20 0M90 96q10-8 20 0"
                    stroke="#222"
                    strokeWidth="4"
                    strokeLinecap="round"
                    fill="none"
                  />
                ) : (
                  <>
                    <circle cx="60" cy="94" r="9" fill="#222" />
                    <circle cx="100" cy="94" r="9" fill="#222" />
                    <circle cx="63" cy="90" r="3" fill="#fff" />
                    <circle cx="103" cy="90" r="3" fill="#fff" />
                  </>
                )}
                {mood === "radiant" && (
                  <path
                    d="M62 116q18 20 36 0z"
                    fill="#7a1f2b"
                    stroke="#222"
                    strokeWidth="3"
                    strokeLinejoin="round"
                  />
                )}
                {mood === "happy" && (
                  <path
                    d="M62 116q18 14 36 0"
                    stroke="#222"
                    strokeWidth="4"
                    strokeLinecap="round"
                    fill="none"
                  />
                )}
                {mood === "hungry" && (
                  <ellipse
                    cx="80"
                    cy="124"
                    rx="9"
                    ry="7"
                    fill="#7a1f2b"
                    stroke="#222"
                    strokeWidth="3"
                  />
                )}
                {mood === "sick" && (
                  <path
                    d="M64 126q16-12 32 0"
                    stroke="#222"
                    strokeWidth="4"
                    strokeLinecap="round"
                    fill="none"
                  />
                )}
                {(mood === "radiant" || mood === "happy") && (
                  <>
                    <circle cx="44" cy="112" r="7" fill="#ff8fa3" opacity="0.6" />
                    <circle cx="116" cy="112" r="7" fill="#ff8fa3" opacity="0.6" />
                  </>
                )}
              </>
            )}
          </g>
        )}
      </g>
    </svg>
  );
}

/** La mascota viva: se cuida entre todos o se desmaya. */
export function PetCard() {
  const n = useNetwork();
  const qc = useQueryClient();
  const q = usePet();
  const winner = useMascotName();
  const [now, setNow] = useState(() => Date.now());
  const [msg, setMsg] = useState("");
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  const care = useMutation({
    mutationFn: async (kind: "feed" | "play") => {
      const { error } = await supabase.rpc("care_pet", { p_kind: kind });
      if (error) throw new Error(error.message);
      return kind;
    },
    onSuccess: async (kind) => {
      haptic(kind === "feed" ? [15, 40, 15] : 12);
      setMsg(kind === "feed" ? "¡Ñam! Le has dado de comer." : "¡Ha jugado contigo!");
      await qc.invalidateQueries({ queryKey: ["pet"] });
    },
    onError: (e: Error) => setMsg(e.message),
  });

  const data = q.data;
  const pet = data?.pet;
  const energy = pet ? energyNow(pet, now) : 0;
  const mood = moodOf(energy);
  const aliveHours =
    pet && mood !== "fainted" ? (now - new Date(pet.alive_since).getTime()) / 3_600_000 : 0;
  const stage = stageOf(aliveHours);
  const mine = (data?.care ?? []).filter((c) => c.user_id === n.user.id);
  const feedLeft = cooldownLeft(mine.find((c) => c.kind === "feed")?.created_at, FEED_WAIT_MS, now);
  const playLeft = cooldownLeft(mine.find((c) => c.kind === "play")?.created_at, PLAY_WAIT_MS, now);
  const last = data?.care[0];
  const lastBy = n.profiles.find((p) => p.id === last?.user_id);
  const month = new Date(now).toISOString().slice(0, 7);
  const tally = new Map<string, number>();
  for (const c of data?.care ?? [])
    if (c.created_at.slice(0, 7) === month) tally.set(c.user_id, (tally.get(c.user_id) ?? 0) + 1);
  const top = [...tally.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3);
  const name = winner.data ?? (mascotClosed(now) ? "Mascota" : "Sin nombre");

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
  return (
    <section className="pet panel" data-mood={mood}>
      <header>
        <div>
          <h2>{name}</h2>
          <small>
            {STAGE_TEXT[stage]} ·{" "}
            {mood === "fainted" ? "se ha desmayado" : `${days} ${days === 1 ? "día" : "días"} viva`}
            {pet.best_hours > 0 ? ` · récord ${Math.floor(Number(pet.best_hours) / 24)} d` : ""}
          </small>
        </div>
        <b className="pet-mood">{MOOD_TEXT[mood]}</b>
      </header>
      <div className="pet-stage">
        <Creature mood={mood} stage={stage} />
        {(mood === "hungry" || mood === "sick") && <span className="pet-bubble">🍖</span>}
      </div>
      <div className="pet-meter" aria-label={`Energía ${Math.round(energy)}%`}>
        <i style={{ width: `${energy}%` }} />
        <span>{Math.round(energy)}%</span>
      </div>
      <div className="pet-actions">
        <button
          type="button"
          className="primary-button"
          disabled={feedLeft > 0 || care.isPending}
          onClick={() => care.mutate("feed")}
        >
          <Drumstick size={16} />{" "}
          {feedLeft > 0
            ? `COMER · ${fmtWait(feedLeft)}`
            : mood === "fainted"
              ? "REANIMAR"
              : "DAR DE COMER"}
        </button>
        <button
          type="button"
          className="secondary-button"
          disabled={playLeft > 0 || care.isPending || mood === "fainted"}
          onClick={() => care.mutate("play")}
        >
          <Gamepad2 size={16} /> {playLeft > 0 ? `JUGAR · ${fmtWait(playLeft)}` : "JUGAR"}
        </button>
      </div>
      {msg && <p className="pet-msg">{msg}</p>}
      <p className="pet-last">
        {last ? (
          <>
            <Heart size={12} aria-hidden="true" /> La cuidó{" "}
            {lastBy?.display_name || lastBy?.username || "alguien"} {ago(last.created_at, now)}.
          </>
        ) : (
          "Nadie la ha cuidado todavía."
        )}{" "}
        Si baja a 0 se desmaya y se pierde la racha de vida: es cosa de todos.
      </p>
      {top.length > 0 && (
        <ol className="pet-top">
          {top.map(([id, c], i) => {
            const p = n.profiles.find((x) => x.id === id);
            return (
              <li key={id}>
                <span>{i + 1}</span>
                <Avatar profile={p} size="small" />
                <b>{p?.display_name || p?.username}</b>
                <small>{c} cuidados este mes</small>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
