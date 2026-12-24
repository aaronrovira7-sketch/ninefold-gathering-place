import { useState } from "react";
import { Database, Download, Image } from "lucide-react";
import { zipSync } from "fflate";
import { Button } from "@/components/ui/button";
import { backupNetworkFn } from "@/lib/backup.functions";

function save(blob: Blob, name: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}
const day = () => new Date().toISOString().slice(0, 10);

export function BackupPanel() {
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");

  async function backupData() {
    setBusy(true);
    try {
      const { tables } = (await backupNetworkFn({ data: { action: "tables" } })) as {
        tables: string[];
      };
      const out: Record<string, unknown[]> = {};
      const skipped: Record<string, string> = {};
      for (const [i, table] of tables.entries()) {
        setStatus(`Tablas ${i + 1}/${tables.length}: ${table}`);
        const rows: unknown[] = [];
        for (let page = 0; page < 500; page++) {
          const r = (await backupNetworkFn({
            data: { action: "rows", table: table as never, page },
          })) as {
            rows: string;
            more: boolean;
            skipped: string;
          };
          if (r.skipped) skipped[table] = r.skipped;
          rows.push(...(JSON.parse(r.rows) as unknown[]));
          if (!r.more) break;
        }
        out[table] = rows;
      }
      const total = Object.values(out).reduce((n, r) => n + r.length, 0);
      save(
        new Blob(
          [
            JSON.stringify(
              { app: "helvetica", date: new Date().toISOString(), tables: out, skipped },
              null,
              1,
            ),
          ],
          { type: "application/json" },
        ),
        `helvetica-datos-${day()}.json`,
      );
      setStatus(`Listo: ${total} filas guardadas en helvetica-datos-${day()}.json`);
    } catch (e) {
      setStatus(e instanceof Error ? e.message : "No se pudo hacer la copia.");
    } finally {
      setBusy(false);
    }
  }

  async function listFiles(prefix: string, acc: string[]) {
    for (let offset = 0; ; offset += 100) {
      const r = (await backupNetworkFn({ data: { action: "files", prefix, offset } })) as {
        entries: { name: string; isFile: boolean }[];
        more: boolean;
      };
      for (const e of r.entries) {
        const p = prefix ? `${prefix}/${e.name}` : e.name;
        if (e.isFile) acc.push(p);
        else await listFiles(p, acc);
      }
      if (!r.more) break;
    }
  }

  async function backupMedia() {
    setBusy(true);
    try {
      setStatus("Buscando fotos y audios…");
      const paths: string[] = [];
      await listFiles("", paths);
      let part = 1;
      let bundle: Record<string, Uint8Array> = {};
      let size = 0;
      const flush = () => {
        if (!Object.keys(bundle).length) return;
        save(
          new Blob([zipSync(bundle, { level: 0 }) as BlobPart], { type: "application/zip" }),
          `helvetica-archivos-${day()}-parte${part}.zip`,
        );
        part++;
        bundle = {};
        size = 0;
      };
      for (let i = 0; i < paths.length; i += 10) {
        setStatus(`Archivos ${Math.min(i + 10, paths.length)}/${paths.length} (zip parte ${part})`);
        const chunk = paths.slice(i, i + 10);
        const { urls } = (await backupNetworkFn({ data: { action: "sign", paths: chunk } })) as {
          urls: { path: string; url: string }[];
        };
        for (const u of urls) {
          if (!u.url) continue;
          const res = await fetch(u.url);
          if (!res.ok) continue;
          const buf = new Uint8Array(await res.arrayBuffer());
          bundle[u.path] = buf;
          size += buf.length;
        }
        if (size > 50 * 1024 * 1024) flush();
      }
      flush();
      setStatus(`Listo: ${paths.length} archivos guardados en ${part - 1} zip(s).`);
    } catch (e) {
      setStatus(e instanceof Error ? e.message : "No se pudo hacer la copia de archivos.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="panel settings-card">
      <h2>COPIA DE SEGURIDAD</h2>
      <p className="settings-description">
        Descarga todo Helvetica a tu dispositivo (datos y fotos/audios) por si el servidor se pausa
        otra vez. Guárdalo en iCloud o Drive.
      </p>
      <div className="settings-actions">
        <Button onClick={backupData} disabled={busy}>
          <Database size={16} /> Descargar datos
        </Button>
        <Button onClick={backupMedia} disabled={busy} variant="secondary">
          <Image size={16} /> Descargar fotos y audios
        </Button>
      </div>
      {status && (
        <p className="settings-description" role="status">
          <Download size={14} /> {status}
        </p>
      )}
    </section>
  );
}
