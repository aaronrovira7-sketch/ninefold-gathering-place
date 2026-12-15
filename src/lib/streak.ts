/** Nivel visual de una racha: 0 (<10), 1 (10-19)… 10 (100 o más). */
export const MAX_STREAK_TIER = 10;
export const streakTier = (streak: number) =>
  Math.min(MAX_STREAK_TIER, Math.max(0, Math.floor(streak / 10)));
