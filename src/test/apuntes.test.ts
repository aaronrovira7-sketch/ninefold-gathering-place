import { describe, expect, it } from "vitest";
import {
  APUNTE_MAX_BYTES,
  apunteFileIssue,
  defaultApunteDeadline,
  formatFileSize,
  isApunteExpired,
  remainingLabel,
  safeApunteFileName,
} from "@/lib/apuntes";

describe("Reglas de Apuntes", () => {
  it("acepta cualquier tipo de archivo hasta 50 MB", () => {
    expect(apunteFileIssue(APUNTE_MAX_BYTES)).toBeNull();
    expect(apunteFileIssue(APUNTE_MAX_BYTES + 1)).toBe("El archivo debe ocupar 50 MB o menos.");
  });

  it("rechaza archivos vacíos", () => {
    expect(apunteFileIssue(0)).toBe("El archivo está vacío.");
  });

  it("mantiene la extensión y limpia el nombre usado en la ruta privada", () => {
    expect(safeApunteFileName("Tema 2 — Álgebra final.PDF")).toBe("Tema-2-Algebra-final.pdf");
    expect(safeApunteFileName("***")).toBe("archivo");
  });

  it("bloquea el archivo en el instante exacto de la fecha límite", () => {
    const now = new Date("2026-12-13T12:00:00Z");
    expect(isApunteExpired("2026-12-13T12:00:00Z", now)).toBe(true);
    expect(isApunteExpired("2026-12-13T12:00:01Z", now)).toBe(false);
  });

  it("explica el tiempo restante", () => {
    const now = new Date("2026-12-13T12:00:00Z");
    expect(remainingLabel("2026-12-13T12:30:00Z", now)).toBe("Quedan 30 min");
    expect(remainingLabel("2026-12-15T12:00:00Z", now)).toBe("Quedan 2 días");
    expect(remainingLabel("2026-12-13T11:59:00Z", now)).toBe("Caducado");
  });

  it("propone una semana de acceso y formatea el tamaño", () => {
    const deadline = defaultApunteDeadline(new Date("2026-12-13T12:00:00Z"));
    expect(deadline).toMatch(/^2026-12-20T/);
    expect(formatFileSize(1536)).toBe("1.5 KB");
    expect(formatFileSize(2 * 1024 * 1024)).toBe("2 MB");
  });
});
