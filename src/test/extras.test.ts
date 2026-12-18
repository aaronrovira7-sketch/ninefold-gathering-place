import { describe, expect, it } from "vitest";
import { STORE_OPENS_AT, pad2, storeCountdown } from "@/lib/tienda";
import { targetSize } from "@/lib/image-compress";
import { geometry } from "@/lib/face-filters";

describe("tienda", () => {
  it("abre el viernes 18 de diciembre de 2026 a las 23:00 en Madrid", () => {
    expect(new Date(STORE_OPENS_AT).toISOString()).toBe("2026-12-18T22:00:00.000Z");
  });
  it("cuenta atrás y estado terminado", () => {
    const c = storeCountdown(STORE_OPENS_AT - (2 * 3600 + 5 * 60 + 9) * 1000);
    expect([c.hours, c.minutes, c.seconds, c.finished]).toEqual([2, 5, 9, false]);
    expect(storeCountdown(STORE_OPENS_AT + 1).finished).toBe(true);
    expect(pad2(7)).toBe("07");
  });
});

describe("compresión de imágenes", () => {
  it("reduce el lado mayor a 1600 y conserva la proporción", () => {
    expect(targetSize(4000, 3000)).toMatchObject({ width: 1600, height: 1200 });
    expect(targetSize(3000, 4000)).toMatchObject({ width: 1200, height: 1600 });
  });
  it("no amplía las imágenes pequeñas", () => {
    expect(targetSize(800, 600)).toMatchObject({ width: 800, height: 600, scale: 1 });
  });
});

describe("filtros de cara", () => {
  const lm: { x: number; y: number }[] = [];
  const set = (i: number, x: number, y: number) => (lm[i] = { x, y });
  set(33, 0.4, 0.4);
  set(263, 0.6, 0.4);
  set(10, 0.5, 0.2);
  set(1, 0.5, 0.5);
  set(13, 0.5, 0.62);
  set(14, 0.5, 0.64);
  set(152, 0.5, 0.8);
  it("calcula la distancia entre ojos y el giro", () => {
    const g = geometry(lm, 1000, 1000, false)!;
    expect(Math.round(g.d)).toBe(200);
    expect(g.roll).toBeCloseTo(0);
  });
  it("con la cámara frontal la imagen va en espejo", () => {
    const g = geometry(lm, 1000, 1000, true)!;
    expect(g.left.x).toBeLessThan(g.right.x);
    expect(Math.round(g.eyes.x)).toBe(500);
  });
  it("devuelve null si faltan puntos", () => {
    expect(geometry([], 100, 100, false)).toBeNull();
  });
});
