/** Tamaño de salida: lado mayor máximo y calidad JPEG. Las fotos de móvil pasan de ~5 MB a ~400 KB. */
export const MAX_SIDE = 1600;
export const JPEG_QUALITY = 0.82;
const SKIP_BELOW = 350 * 1024;

export function targetSize(width: number, height: number, max = MAX_SIDE) {
  const scale = Math.min(1, max / Math.max(width, height));
  return { width: Math.round(width * scale), height: Math.round(height * scale), scale };
}

/**
 * Reduce y recomprime una foto antes de subirla: carga mucho más rápido para todos.
 * Respeta la orientación del móvil. Si algo falla o no compensa, devuelve la original.
 */
export async function compressImage(file: File): Promise<File> {
  if (typeof createImageBitmap === "undefined" || typeof document === "undefined") return file;
  if (file.type === "image/gif" || file.size <= SKIP_BELOW) return file;
  try {
    const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
    const { width, height, scale } = targetSize(bitmap.width, bitmap.height);
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) return file;
    ctx.fillStyle = "#fff"; // PNG con transparencia -> fondo blanco en JPEG
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(bitmap, 0, 0, width, height);
    bitmap.close?.();
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/jpeg", JPEG_QUALITY),
    );
    if (!blob || (scale === 1 && blob.size >= file.size)) return file;
    const name = file.name.replace(/\.[^.]+$/, "") + ".jpg";
    return new File([blob], name, { type: "image/jpeg", lastModified: Date.now() });
  } catch {
    return file;
  }
}
