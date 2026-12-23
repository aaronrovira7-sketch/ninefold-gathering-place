/** La energía de la mascota baja 100 puntos cada 36 h y se recupera entre todos. */
export const DECAY_PER_HOUR = 100 / 36;
export const FEED_WAIT_MS = 4 * 3_600_000;
export const PLAY_WAIT_MS = 2 * 3_600_000;
export const WARM_WAIT_MS = 3 * 3_600_000;
export const DRINK_WAIT_MS = 30 * 60_000;
export const DRUNK_WINDOW_MS = 3 * 3_600_000;

/** Nivel de borrachera 0-3 según las copas de las últimas 3 h. */
export function drunkLevel(drinks: { created_at: string }[], now = Date.now()) {
  const n = drinks.filter((d) => now - new Date(d.created_at).getTime() < DRUNK_WINDOW_MS).length;
  return n >= 5 ? 3 : n >= 3 ? 2 : n >= 1 ? 1 : 0;
}
export const WASH_WAIT_MS = 3 * 3_600_000;
export const TRAIN_WAIT_MS = 8 * 3_600_000;
export const REST_WAIT_MS = 4 * 3_600_000;
export const MEDICINE_WAIT_MS = 12 * 3_600_000;

export type PetRow = {
  energy: number;
  updated_at: string;
  alive_since: string;
  best_hours: number;
  hunger: number;
  happiness: number;
  cleanliness: number;
  health: number;
  xp: number;
  level: number;
  coins: number;
};

export function energyNow(p: PetRow, now = Date.now()) {
  const hours = (now - new Date(p.updated_at).getTime()) / 3_600_000;
  return Math.max(0, Math.min(100, Number(p.energy) - hours * DECAY_PER_HOUR));
}

export type PetStats = { hunger: number; happiness: number; cleanliness: number; health: number; xp: number; level: number; coins: number };

export function petStatsNow(p: PetRow, now = Date.now()): PetStats {
  const hours = Math.max(0, (now - new Date(p.updated_at).getTime()) / 3_600_000);
  const hunger = Math.max(0, Number(p.hunger ?? 80) - hours * 2);
  const happiness = Math.max(0, Number(p.happiness ?? 75) - hours * 1.25);
  const cleanliness = Math.max(0, Number(p.cleanliness ?? 90) - hours * 1.1);
  const healthBase = Number(p.health ?? 100);
  const health = Math.max(0, Math.min(100, healthBase + (Math.min(hunger, happiness, cleanliness) < 20 ? -hours * 1.5 : Math.min(hunger, happiness, cleanliness) > 65 ? hours * 0.35 : 0)));
  return { hunger, happiness, cleanliness, health, xp: Number(p.xp ?? 0), level: Number(p.level ?? 1), coins: Number(p.coins ?? 0) };
}

export type Mood = "radiant" | "happy" | "hungry" | "sick" | "fainted";
export function moodOf(energy: number, stats?: PetStats): Mood {
  if (energy <= 0) return "fainted";
  if (stats && stats.health < 20) return "sick";
  if (energy < 15 || (stats && stats.cleanliness < 12)) return "sick";
  if (energy < 40 || (stats && stats.hunger < 25)) return "hungry";
  if (energy < 70 || (stats && (stats.happiness < 35 || stats.health < 55))) return "happy";
  return "radiant";
}
export const MOOD_TEXT: Record<Mood, string> = {
  radiant: "Radiante",
  happy: "Contenta",
  hungry: "Con hambre",
  sick: "Enferma, ¡ayudadla!",
  fainted: "Desmayada",
};

export type Stage = "egg" | "baby" | "young" | "adult" | "legend";
export function stageOf(aliveHours: number): Stage {
  const d = aliveHours / 24;
  if (d < 1) return "egg";
  if (d < 5) return "baby";
  if (d < 10) return "young";
  if (d < 20) return "adult";
  return "legend";
}
export const STAGE_TEXT: Record<Stage, string> = {
  egg: "Huevo",
  baby: "Bebé",
  young: "Joven",
  adult: "Adulta",
  legend: "Legendaria",
};

/** Tiempo que falta (ms) hasta poder repetir una acción. */
export function cooldownLeft(lastAt: string | undefined, waitMs: number, now = Date.now()) {
  if (!lastAt) return 0;
  return Math.max(0, new Date(lastAt).getTime() + waitMs - now);
}

export function fmtWait(ms: number) {
  const m = Math.ceil(ms / 60_000);
  return m >= 60 ? `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, "0")} min` : `${m} min`;
}

export function ago(iso: string, now = Date.now()) {
  const m = Math.max(0, Math.floor((now - new Date(iso).getTime()) / 60_000));
  if (m < 1) return "ahora mismo";
  if (m < 60) return `hace ${m} min`;
  const h = Math.floor(m / 60);
  return h < 24 ? `hace ${h} h` : `hace ${Math.floor(h / 24)} d`;
}

/** Cuánto falta para eclosionar (el huevo se abre tras 24 h vivo): 0-100. */
export const hatchPercent = (aliveHours: number) =>
  Math.min(100, Math.round((aliveHours / 24) * 100));
