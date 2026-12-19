import { describe, expect, it } from "vitest";
import { DROP_FROM, DROP_TO, dropMinute, dropPost, hhmm } from "@/lib/drop";

describe("caída diaria", () => {
  it("la hora es estable y cae dentro de la franja", () => {
    for (let d = 1; d <= 28; d++) {
      const day = `2026-12-${String(d).padStart(2, "0")}`;
      const m = dropMinute(day);
      expect(m).toBe(dropMinute(day));
      expect(m).toBeGreaterThanOrEqual(DROP_FROM);
      expect(m).toBeLessThanOrEqual(DROP_TO);
    }
    expect(hhmm(13 * 60 + 5)).toBe("13:05");
  });
  it("nunca elige posts anónimos ni confesiones", () => {
    const base = { image_path: null, created_at: "", author_id: "a" } as never;
    const posts = [
      { ...(base as object), id: "1", body: "x".repeat(40), anonymous: true, category: "GENERAL" },
      {
        ...(base as object),
        id: "2",
        body: "x".repeat(40),
        anonymous: false,
        category: "CONFESSIONS",
      },
    ] as never;
    expect(dropPost(posts, "2026-12-19")).toBeNull();
  });
});
