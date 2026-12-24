/** Nivel visual de una racha: 0 (<10), 1 (10-19)… 10 (100 o más). */
export const MAX_STREAK_TIER = 10;
export const streakTier = (streak: number) =>
  Math.min(MAX_STREAK_TIER, Math.max(0, Math.floor(streak / 10)));

/** Días en los que nadie puede perder la racha (Nochebuena y Navidad). No suman, pero tampoco rompen. */
export const FROZEN_DAYS: ReadonlySet<string> = new Set(["2026-12-24", "2026-12-25"]);

const shiftDay = (day: string, n: number) => {
  const d = new Date(`${day}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};

/** Día anterior, saltando los días congelados en los que no hubo dump. */
function prevLive(day: string, has: (d: string) => boolean) {
  let d = shiftDay(day, -1);
  while (FROZEN_DAYS.has(d) && !has(d)) d = shiftDay(d, -1);
  return d;
}

/** Racha actual de un usuario: hoy (o ayer, de gracia) cuenta; los días congelados vacíos se saltan. */
export function currentStreak(days: ReadonlySet<string>, today: string) {
  const has = (d: string) => days.has(d);
  let head = today;
  while (FROZEN_DAYS.has(head) && !has(head)) head = shiftDay(head, -1);
  const start = has(head) ? head : has(prevLive(head, has)) ? prevLive(head, has) : "";
  if (!start) return 0;
  let count = 0;
  let cursor = start;
  while (has(cursor)) {
    count += 1;
    cursor = prevLive(cursor, has);
  }
  return count;
}
