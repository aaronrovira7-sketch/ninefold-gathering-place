import { daysAgo } from "./network-data";
import { madridDay } from "./dump";
import { FROZEN_DAYS } from "./streak";

type DumpDay = { user_id: string; day: string };

/** Cuántos tienen que subir DUMP para cumplir la misión del día (el 80 % del círculo). */
export const quorum = (members: number) => Math.max(1, Math.ceil(members * 0.8));

/** Racha del círculo: días seguidos en que se cumplió la misión (hoy cuenta si ya está cumplida). */
export function circleStreak(dumps: DumpDay[], members: number, today = madridDay()) {
  const byDay = new Map<string, Set<string>>();
  for (const d of dumps) {
    if (!byDay.has(d.day)) byDay.set(d.day, new Set());
    byDay.get(d.day)!.add(d.user_id);
  }
  const need = quorum(members);
  const ok = (day: string) => (byDay.get(day)?.size ?? 0) >= need;
  // Los días congelados (Navidad) sin misión cumplida no suman ni rompen la racha.
  const skip = (day: string) => FROZEN_DAYS.has(day) && !ok(day);
  let count = 0;
  let back = 0;
  while (back <= 44 && skip(daysAgo(back, today))) back += 1;
  if (!ok(daysAgo(back, today))) back += 1;
  while (back <= 44) {
    const day = daysAgo(back, today);
    if (skip(day)) {
      back += 1;
      continue;
    }
    if (!ok(day)) break;
    count += 1;
    back += 1;
  }
  return count;
}

/** Milisegundos hasta las 00:00 de Madrid. */
export function msToMidnight(now = Date.now()) {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/Madrid",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  }).formatToParts(new Date(now));
  const g = (t: string) => Number(parts.find((p) => p.type === t)?.value ?? 0) % 24;
  return ((23 - g("hour")) * 3600 + (59 - g("minute")) * 60 + (60 - g("second"))) * 1000;
}

export function leftLabel(ms: number) {
  const h = Math.floor(ms / 3_600_000);
  const m = Math.floor((ms % 3_600_000) / 60_000);
  return h > 0 ? `${h} h ${String(m).padStart(2, "0")} min` : `${m} min`;
}
