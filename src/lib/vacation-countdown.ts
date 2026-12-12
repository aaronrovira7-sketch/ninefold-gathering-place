// El 22 de diciembre Madrid está en CET (UTC+1): las 12:00 locales son las 11:00 UTC.
const VACATION_START = Date.UTC(2026, 11, 1, 11);
const VACATION_TARGET = Date.UTC(2026, 11, 22, 11);
const DAY_IN_MS = 24 * 60 * 60 * 1000;
const SECOND_IN_MS = 1000;

export type VacationCountdown = {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  progress: number;
  finished: boolean;
};

export function getVacationCountdown(now = Date.now()): VacationCountdown {
  const remainingMs = Math.max(0, VACATION_TARGET - now);
  const totalSeconds = Math.floor(remainingMs / SECOND_IN_MS);
  const elapsed = Math.min(
    1,
    Math.max(0, (now - VACATION_START) / (VACATION_TARGET - VACATION_START)),
  );

  return {
    days: Math.ceil(remainingMs / DAY_IN_MS),
    hours: Math.floor(totalSeconds / 3600) % 24,
    minutes: Math.floor(totalSeconds / 60) % 60,
    seconds: totalSeconds % 60,
    progress: Math.round(elapsed * 100),
    finished: remainingMs === 0,
  };
}
