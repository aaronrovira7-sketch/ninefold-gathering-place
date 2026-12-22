import { useState } from "react";
import { CheckCircle2, Database, Image, LoaderCircle, RefreshCw, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { migrateNetworkMediaFn } from "@/lib/media-migration.functions";

type MigrationReport = {
  total: number;
  totalBytes: number;
  webpCount: number;
  gifCount: number;
  cursor: string;
  processed: number;
  converted: number;
  skipped: number;
  failed: number;
  done: boolean;
  errors: string[];
};

function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function MediaMigrationPanel() {
  const [report, setReport] = useState<MigrationReport | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function scan() {
    setBusy(true);
    setError("");
    setReport(null);
    try {
      const result = await migrateNetworkMediaFn({ data: { action: "scan" } });
      setReport({ ...result, cursor: "", errors: [] });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No se pudo analizar el almacenamiento.");
    } finally {
      setBusy(false);
    }
  }

  async function processBatch() {
    if (!report || report.done || busy) return;
    setBusy(true);
    setError("");
    try {
      const result = await migrateNetworkMediaFn({
        data: { action: "batch", cursor: report.cursor },
      });
      setReport((current) =>
        current
          ? {
              ...current,
              cursor: result.cursor,
              processed: current.processed + result.processed,
              converted: current.converted + result.converted,
              skipped: current.skipped + result.skipped,
              failed: current.failed + result.failed,
              done: result.done,
              errors: [...current.errors, ...result.errors].slice(-30),
            }
          : current,
      );
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "El lote no se pudo completar.");
    } finally {
      setBusy(false);
    }
  }

  const progress = report?.total
    ? Math.min(100, Math.round((report.processed / report.total) * 100))
    : report?.done
      ? 100
      : 0;

  return (
    <section className="panel settings-card">
      <h2>06 / OPTIMIZACIÓN DEL ALMACENAMIENTO</h2>
      <p className="settings-description">
        <ShieldCheck size={15} /> Herramienta privada de administración. Analiza las imágenes del
        bucket de red y convierte JPG/PNG a WebP en lotes pequeños.
      </p>
      <p className="settings-description">
        Los originales se guardan en <code>_originals/</code>. Las rutas que usa la aplicación no
        cambian; GIF y WebP se dejan intactos.
      </p>

      {!report ? (
        <Button type="button" onClick={scan} disabled={busy}>
          {busy ? <LoaderCircle className="animate-spin" /> : <Database />}
          ANALIZAR IMÁGENES
        </Button>
      ) : (
        <>
          <div className="settings-description" aria-live="polite">
            <p><b>{report.total}</b> imágenes JPG/PNG detectadas · {formatBytes(report.totalBytes)}</p>
            <p>{report.webpCount} WebP ya existentes · {report.gifCount} GIF preservados</p>
            <p>
              Progreso: {report.processed}/{report.total} · {progress}%
            </p>
            <progress value={report.processed} max={Math.max(report.total, 1)} />
            <p>
              Convertidas: <b>{report.converted}</b> · Sin reducción: {report.skipped} · Errores: {report.failed}
            </p>
          </div>
          {report.done ? (
            <p className="success-message" role="status">
              <CheckCircle2 size={15} /> Análisis de lotes completado. Los originales siguen en
              _originals/.
            </p>
          ) : (
            <Button type="button" onClick={processBatch} disabled={busy}>
              {busy ? <LoaderCircle className="animate-spin" /> : <Image />}
              {busy ? "PROCESANDO…" : "PROCESAR SIGUIENTE LOTE"}
            </Button>
          )}
          <Button type="button" variant="outline" onClick={scan} disabled={busy}>
            <RefreshCw /> VOLVER A ANALIZAR
          </Button>
          {report.errors.length > 0 && (
            <div className="form-error" role="alert">
              <b>Archivos que necesitan revisión</b>
              {report.errors.map((item) => <p key={item}>{item}</p>)}
            </div>
          )}
        </>
      )}
      {error && <p className="form-error" role="alert">{error}</p>}
    </section>
  );
}
