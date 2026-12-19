import { describe, expect, it } from "vitest";
import { quorum, circleStreak, leftLabel } from "@/lib/mission";

describe("misión del círculo", () => {
  it("quórum del 80 %", () => {
    expect(quorum(9)).toBe(8);
    expect(quorum(1)).toBe(1);
  });
  it("racha del círculo cuenta días seguidos con quórum", () => {
    const today = "2026-12-19";
    const mk = (day: string, n: number) =>
      Array.from({ length: n }, (_, i) => ({ user_id: `u${i}`, day }));
    const dumps = [...mk("2026-12-19", 8), ...mk("2026-12-18", 9), ...mk("2026-12-17", 3)];
    expect(circleStreak(dumps, 9, today)).toBe(2);
    // si hoy aún no hay quórum, no rompe la racha de ayer
    expect(circleStreak([...mk("2026-12-18", 9), ...mk("2026-12-17", 9)], 9, today)).toBe(2);
  });
  it("formatea el tiempo restante", () => {
    expect(leftLabel(3 * 3_600_000 + 5 * 60_000)).toBe("3 h 05 min");
  });
});
