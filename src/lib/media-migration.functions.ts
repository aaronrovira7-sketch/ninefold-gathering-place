import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const BUCKET = "network-media";
const BACKUP_PREFIX = "_originals";
const BATCH_SIZE = 3;
const MAX_FILES = 5000;

type StorageFile = {
  path: string;
  mimeType: string;
  size: number;
};

function isJpegOrPng(file: StorageFile) {
  const mime = file.mimeType.toLowerCase();
  if (mime === "image/webp" || mime === "image/gif" || mime === "image/avif") return false;
  const extension = file.path.toLowerCase().split(".").pop();
  return (
    mime === "image/jpeg" ||
    mime === "image/png" ||
    extension === "jpg" ||
    extension === "jpeg" ||
    extension === "png"
  );
}

function isWebp(bytes: Uint8Array) {
  return (
    bytes.length >= 12 &&
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  );
}

export const migrateNetworkMediaFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    z.object({
      action: z.enum(["scan", "batch"]),
      cursor: z.string().max(1024).optional(),
    }),
  )
  .handler(async ({ data, context }) => {
    const userId = (context as { userId: string }).userId;
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    // The service-role client is only reachable after validating the signed-in owner.
    const { data: profile, error: profileError } = await supabaseAdmin
      .from("profiles")
      .select("username")
      .eq("id", userId)
      .maybeSingle();

    if (profileError || profile?.username !== "aaron") {
      throw new Error("No tienes permiso para administrar el almacenamiento.");
    }

    const bucket = supabaseAdmin.storage.from(BUCKET);
    const files: StorageFile[] = [];
    const backupPaths = new Set<string>();

    async function walk(prefix: string, depth: number): Promise<void> {
      if (depth > 8) throw new Error("La estructura del almacenamiento es demasiado profunda.");
      let offset = 0;

      while (true) {
        const { data: entries, error } = await bucket.list(prefix, {
          limit: 100,
          offset,
          sortBy: { column: "name", order: "asc" },
        });
        if (error) throw new Error(`No se pudo leer ${prefix || "el bucket"}: ${error.message}`);
        if (!entries?.length) break;

        for (const raw of entries) {
          const entry = raw as typeof raw & {
            id: string | null;
            metadata?: { mimetype?: string; size?: number } | null;
          };
          const path = prefix ? `${prefix}/${entry.name}` : entry.name;

          if (entry.id === null) {
            await walk(path, depth + 1);
            continue;
          }
          if (path.startsWith(`${BACKUP_PREFIX}/`)) {
            backupPaths.add(path);
            continue;
          }

          files.push({
            path,
            mimeType: entry.metadata?.mimetype ?? "",
            size: Number(entry.metadata?.size ?? 0),
          });
          if (files.length > MAX_FILES) {
            throw new Error(`Se han encontrado más de ${MAX_FILES} archivos. Divide la migración antes de continuar.`);
          }
        }

        if (entries.length < 100) break;
        offset += 100;
      }
    }

    await walk("", 0);
    files.sort((a, b) => a.path.localeCompare(b.path));

    const candidates = files.filter(
      (file) =>
        !file.path.startsWith(`${BACKUP_PREFIX}/`) &&
        isJpegOrPng(file) &&
        file.size > 0,
    );
    const webpCount = files.filter(
      (file) =>
        !file.path.startsWith(`${BACKUP_PREFIX}/`) &&
        (file.mimeType.toLowerCase() === "image/webp" ||
          file.path.toLowerCase().endsWith(".webp")),
    ).length;
    const gifCount = files.filter(
      (file) => file.mimeType.toLowerCase() === "image/gif" || file.path.toLowerCase().endsWith(".gif"),
    ).length;

    if (data.action === "scan") {
      return {
        total: candidates.length,
        totalBytes: candidates.reduce((sum, file) => sum + file.size, 0),
        webpCount,
        gifCount,
        cursor: "",
        processed: 0,
        converted: 0,
        skipped: 0,
        failed: 0,
        done: candidates.length === 0,
        errors: [] as string[],
      };
    }

    const cursor = data.cursor ?? "";
    // A path cursor stays stable even as converted files change their MIME type to WebP.
    const remaining = candidates.filter((file) => file.path > cursor);
    const batch = remaining.slice(0, BATCH_SIZE);
    let converted = 0;
    let skipped = 0;
    let failed = 0;
    const errors: string[] = [];

    for (const file of batch) {
      try {
        const { data: original, error: originalError } = await bucket.download(file.path);
        if (originalError || !original) {
          throw new Error(originalError?.message ?? "No se pudo descargar el original.");
        }

        const supabaseUrl = process.env["SUPABASE_URL"];
        const serviceKey = process.env["SUPABASE_SERVICE_ROLE_KEY"];
        if (!supabaseUrl || !serviceKey) {
          throw new Error("Falta la configuración privada de Supabase en el servidor.");
        }
        const encodedPath = file.path.split("/").map(encodeURIComponent).join("/");
        const params = new URLSearchParams({ width: "1600", height: "1600", resize: "contain", quality: "80" });
        const headers = new Headers({ apikey: serviceKey, Accept: "image/webp" });
        if (!serviceKey.startsWith("sb_secret_") && !serviceKey.startsWith("sb_publishable_")) {
          headers.set("Authorization", `Bearer ${serviceKey}`);
        }
        const response = await fetch(
          `${supabaseUrl}/storage/v1/render/image/authenticated/${BUCKET}/${encodedPath}?${params}`,
          { headers },
        );
        if (!response.ok) {
          const detail = (await response.text()).slice(0, 180);
          throw new Error(`Supabase Image Transformations respondió ${response.status}${detail ? `: ${detail}` : ""}.`);
        }
        const optimized = await response.blob();
        const signature = new Uint8Array(await optimized.slice(0, 12).arrayBuffer());
        if (!isWebp(signature)) {
          throw new Error("La transformación no devolvió un archivo WebP válido.");
        }
        if (optimized.size >= original.size) {
          skipped += 1;
          continue;
        }

        const backupPath = `${BACKUP_PREFIX}/${file.path}`;
        if (!backupPaths.has(backupPath)) {
          const { error: backupError } = await bucket.upload(backupPath, original, {
            contentType: file.mimeType || original.type || "application/octet-stream",
            cacheControl: "31536000",
            upsert: false,
          });
          if (backupError) throw new Error(`No se pudo guardar el original: ${backupError.message}`);
          backupPaths.add(backupPath);
        }

        const { error: uploadError } = await bucket.upload(file.path, optimized, {
          contentType: "image/webp",
          cacheControl: "3600",
          upsert: true,
        });
        if (uploadError) {
          throw new Error(`No se pudo guardar la versión WebP: ${uploadError.message}`);
        }
        converted += 1;
      } catch (error) {
        failed += 1;
        errors.push(
          `${file.path}: ${error instanceof Error ? error.message : "Error desconocido"}`,
        );
      }
    }

    const nextCursor = batch[batch.length - 1]?.path ?? cursor;
    const done = !candidates.some((file) => file.path > nextCursor);
    return {
      total: candidates.length,
      totalBytes: candidates.reduce((sum, file) => sum + file.size, 0),
      webpCount,
      gifCount,
      cursor: nextCursor,
      processed: batch.length,
      converted,
      skipped,
      failed,
      done,
      errors,
    };
  });
