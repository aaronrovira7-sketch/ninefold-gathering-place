import { madridDay } from "./dump";
import type { Post } from "./network";

export const DROP_FROM = 13 * 60; // 13:00 Madrid
export const DROP_TO = 22 * 60 + 45; // última salida posible 22:45
export const DROP_MINUTES = 15;

function hash(str: string) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** Minuto del día (Madrid) en que cae la sorpresa de hoy: igual para todos, secreto hasta que ocurre. */
export function dropMinute(day: string) {
  return DROP_FROM + (hash(`helvetica-drop:${day}`) % (DROP_TO - DROP_FROM + 1));
}

export function madridMinutes(now = Date.now()) {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/Madrid",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  }).formatToParts(new Date(now));
  const g = (t: string) => Number(parts.find((p) => p.type === t)?.value ?? 0) % 24;
  return g("hour") * 60 + g("minute") + g("second") / 60;
}

export type DropPhase =
  | { phase: "before"; day: string }
  | { phase: "live"; day: string; secondsLeft: number; at: number }
  | { phase: "after"; day: string; at: number };

export function dropPhase(now = Date.now()): DropPhase {
  const day = madridDay(new Date(now));
  const at = dropMinute(day);
  const m = madridMinutes(now);
  if (m < at) return { phase: "before", day };
  if (m < at + DROP_MINUTES)
    return { phase: "live", day, at, secondsLeft: Math.ceil((at + DROP_MINUTES - m) * 60) };
  return { phase: "after", day, at };
}

export const hhmm = (min: number) =>
  `${String(Math.floor(min / 60)).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`;

/** El recuerdo del día: un post del círculo elegido al azar (igual para todos), nunca anónimo. */
export function dropPost(posts: Post[], day: string): Post | null {
  const pool = posts.filter(
    (p) =>
      !p.anonymous && p.category !== "CONFESSIONS" && (p.image_path || p.body.trim().length >= 25),
  );
  if (!pool.length) return null;
  const sorted = [...pool].sort((a, b) => a.id.localeCompare(b.id));
  return sorted[hash(`helvetica-memory:${day}`) % sorted.length]!;
}

const key = (uid: string, day: string) => `helvetica-drop:${uid}:${day}`;
export function dropSeen(uid: string, day: string) {
  try {
    return localStorage.getItem(key(uid, day));
  } catch {
    return null;
  }
}
export function markDrop(uid: string, day: string, value: "live" | "late") {
  try {
    if (!localStorage.getItem(key(uid, day)) || value === "live")
      localStorage.setItem(key(uid, day), value);
  } catch {
    /* ignorar */
  }
}

/** Caídas vistas en directo seguidas (hasta hoy o ayer), guardado en el móvil. */
export function dropStreak(uid: string, today: string) {
  let count = 0;
  const d = new Date(`${today}T12:00:00Z`);
  const live = () => dropSeen(uid, d.toISOString().slice(0, 10)) === "live";
  if (!live()) d.setUTCDate(d.getUTCDate() - 1);
  while (count < 60 && live()) {
    count += 1;
    d.setUTCDate(d.getUTCDate() - 1);
  }
  return count;
}
