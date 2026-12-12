import { describe, expect, it } from "vitest";
import { getVacationCountdown } from "@/lib/vacation-countdown";

describe("getVacationCountdown", () => {
  const target = Date.UTC(2026, 11, 22, 11);

  it("counts down to noon in Madrid on December 22", () => {
    expect(getVacationCountdown(target - 10 * 24 * 60 * 60 * 1000)).toMatchObject({
      days: 10,
      hours: 0,
      minutes: 0,
      seconds: 0,
      finished: false,
    });
  });

  it("includes partial days and breaks the remainder into clock units", () => {
    expect(getVacationCountdown(target - (26 * 60 * 60 + 4 * 60 + 8) * 1000)).toMatchObject({
      days: 2,
      hours: 2,
      minutes: 4,
      seconds: 8,
    });
  });

  it("stops cleanly when the vacation time has arrived", () => {
    expect(getVacationCountdown(target)).toMatchObject({
      days: 0,
      hours: 0,
      minutes: 0,
      seconds: 0,
      progress: 100,
      finished: true,
    });
  });
});
