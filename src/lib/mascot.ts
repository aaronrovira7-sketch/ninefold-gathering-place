/** Las elecciones cierran al acabar el 25 de diciembre de 2026 (00:00 del 26, hora de Madrid). */
export const MASCOT_CLOSES_AT = Date.UTC(2026, 11, 25, 23, 0, 0);
export const MAX_PROPOSALS = 3;
export const mascotClosed = (now = Date.now()) => now >= MASCOT_CLOSES_AT;

export function mascotLeft(now = Date.now()) {
  const s = Math.max(0, Math.floor((MASCOT_CLOSES_AT - now) / 1000));
  return {
    d: Math.floor(s / 86400),
    h: Math.floor((s % 86400) / 3600),
    m: Math.floor((s % 3600) / 60),
    s: s % 60,
  };
}
