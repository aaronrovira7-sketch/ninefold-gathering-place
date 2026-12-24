import { describe, expect, it } from "vitest";
import { currentStreak } from "@/lib/streak";

const s = (...d: string[]) => new Set(d);
describe("racha congelada 24 y 25 dic", () => {
  it("no se pierde si se falla 24 y 25", () => {
    expect(currentStreak(s("2026-12-22", "2026-12-23"), "2026-12-25")).toBe(2);
    expect(currentStreak(s("2026-12-22", "2026-12-23"), "2026-12-26")).toBe(2);
  });
  it("los días congelados con dump sí suman", () => {
    expect(currentStreak(s("2026-12-23", "2026-12-24"), "2026-12-25")).toBe(2);
  });
  it("se rompe si se falla el 26 y ya es 27", () => {
    expect(currentStreak(s("2026-12-23"), "2026-12-27")).toBe(0);
  });
  it("sin racha previa no se inventa una", () => {
    expect(currentStreak(s(), "2026-12-25")).toBe(0);
  });
});
