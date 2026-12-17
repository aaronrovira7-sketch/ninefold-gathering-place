/** La tienda de rachas abre el viernes 18 de diciembre de 2026 a las 23:00 (hora de Madrid, CET = UTC+1). */
export const STORE_OPENS_AT = Date.UTC(2026, 11, 18, 22, 0, 0);

export function storeCountdown(now = Date.now()) {
  const ms = Math.max(0, STORE_OPENS_AT - now);
  const total = Math.floor(ms / 1000);
  return {
    hours: Math.floor(total / 3600),
    minutes: Math.floor(total / 60) % 60,
    seconds: total % 60,
    finished: ms === 0,
  };
}

export const pad2 = (n: number) => String(n).padStart(2, "0");
