import { describe, it, expect } from "vitest";
import { madridDay, nextMonth, uploadIssue } from "@/lib/dump";
describe("DUMP.", () => {
  it("cierra el día en Madrid en invierno", () => {
    expect(madridDay(new Date("2026-12-12T23:00:00Z"))).toBe("2026-12-13");
  });
  it("respeta el horario de verano", () => {
    expect(madridDay(new Date("2026-07-01T22:00:00Z"))).toBe("2026-07-02");
  });
  it("reinicia el mes incluso al cambiar de año", () => {
    expect(nextMonth("2026-12")).toBe("2027-01-01");
  });
  it("solo permite fotos hasta 10 MB", () => {
    expect(uploadIssue("image/jpeg", 1024)).toBeNull();
    expect(uploadIssue("text/plain", 1024)).not.toBeNull();
    expect(uploadIssue("image/png", 11 * 1024 * 1024)).not.toBeNull();
  });
});
