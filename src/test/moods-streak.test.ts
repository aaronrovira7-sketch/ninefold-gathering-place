import { describe, expect, it } from "vitest";
import { MOODS, moodByKey } from "@/lib/moods";
import { streakTier } from "@/lib/streak";

describe("moods and streak tiers", () => {
  it("has 15 unique moods", () => {
    expect(MOODS).toHaveLength(15);
    expect(new Set(MOODS.map((m) => m.key)).size).toBe(15);
    expect(moodByKey("aprobado")?.label).toBe("Aprobado");
    expect(moodByKey("nope")).toBeUndefined();
  });

  it("maps streaks to tiers capped at 10", () => {
    expect([0, 9, 10, 29, 30, 99, 100, 500].map(streakTier)).toEqual([0, 0, 1, 2, 3, 9, 10, 10]);
  });
});
