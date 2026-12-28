/** Imágenes listas para web: lado máximo 1600 px y WebP con calidad equilibrada. */
export const MAX_SIDE = 1600;
export const WEBP_QUALITY = 0.8;

export function targetSize(width: number, height: number, max = MAX_SIDE) {
  const scale = Math.min(1, max / Math.max(width, height));
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)), scale };
}

/** Reduce imágenes grandes aunque pesen poco; conserva transparencia en WebP y GIF animados. */
export async function compressImage(
  file: File,
  max = MAX_SIDE,
  quality = WEBP_QUALITY,
  normalizeOrientation = false,
): Promise<File> {
  if (file.type === "image/gif" || typeof createImageBitmap === "undefined" || typeof document === "undefined") return file;
  let bitmap: ImageBitmap | undefined;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
    const { width, height } = targetSize(bitmap.width, bitmap.height, max);
    if (!normalizeOrientation && width === bitmap.width && height === bitmap.height && file.size <= 300 * 1024) return file;

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) return file;
    ctx.drawImage(bitmap, 0, 0, width, height);

    let blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, "image/webp", quality));
    let extension = "webp";
    if (!blob || blob.type !== "image/webp") {
      blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, "image/jpeg", 0.82));
      extension = "jpg";
    }
    if (!blob || (!normalizeOrientation && blob.size >= file.size)) return file;
    const name = file.name.replace(/\.[^.]+$/, "") + "." + extension;
    return new File([blob], name, { type: blob.type, lastModified: Date.now() });
  } catch {
    return file;
  } finally {
    bitmap?.close();
  }
}
