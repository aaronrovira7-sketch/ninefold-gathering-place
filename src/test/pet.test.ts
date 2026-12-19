import { describe, expect, it } from "vitest";
import { cooldownLeft, energyNow, moodOf, stageOf } from "@/lib/pet";

describe("mascota viva", () => {
  const base = {
    updated_at: "2026-12-19T10:00:00Z",
    alive_since: "2026-12-19T10:00:00Z",
    best_hours: 0,
  };
  it("la energía baja 100 puntos cada 36 horas", () => {
    const t = new Date("2026-12-19T10:00:00Z").getTime();
    expect(energyNow({ ...base, energy: 100 }, t + 18 * 3_600_000)).toBeCloseTo(50, 1);
    expect(energyNow({ ...base, energy: 20 }, t + 36 * 3_600_000)).toBe(0);
  });
  it("estados de ánimo y etapas", () => {
    expect(moodOf(0)).toBe("fainted");
    expect(moodOf(10)).toBe("sick");
    expect(moodOf(30)).toBe("hungry");
    expect(moodOf(80)).toBe("radiant");
    expect(stageOf(30)).toBe("baby");
    expect(stageOf(24 * 20)).toBe("legend");
  });
  it("cooldown", () => {
    const t = Date.now();
    expect(cooldownLeft(new Date(t - 1000).toISOString(), 5000, t)).toBe(4000);
    expect(cooldownLeft(undefined, 5000, t)).toBe(0);
  });
});
