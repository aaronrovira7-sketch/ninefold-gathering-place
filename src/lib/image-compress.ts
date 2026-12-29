/** Imágenes listas para web: lado máximo 1600 px y WebP con calidad equilibrada. */
export const MAX_SIDE = 1600;
export const WEBP_QUALITY = 0.8;

export function targetSize(width: number, height: number, max = MAX_SIDE) {
  const scale = Math.min(1, max / Math.max(width, height));
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
    scale,
  };
}

/**
 * Las fotos hechas con la cámara frontal suelen guardarse en espejo.
 * Los metadatos EXIF las delatan ("... front camera ..."): las devolvemos a su sentido real.
 */
export async function isFrontCameraPhoto(file: File): Promise<boolean> {
  try {
    const head = new Uint8Array(await file.slice(0, 256 * 1024).arrayBuffer());
    let text = "";
    for (let i = 0; i < head.length; i++) text += String.fromCharCode(head[i]!);
    return /front[ _-]?(facing )?camera|front[ _-]?cam\b/i.test(text);
  } catch {
    return false;
  }
}

function drawOriented(
  ctx: CanvasRenderingContext2D,
  source: CanvasImageSource,
  width: number,
  height: number,
  flip: boolean,
) {
  if (flip) {
    ctx.translate(width, 0);
    ctx.scale(-1, 1);
  }
  ctx.drawImage(source, 0, 0, width, height);
}

function canvasBlob(canvas: HTMLCanvasElement, type: string, quality: number) {
  return new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, quality));
}

/**
 * Normaliza usando el decodificador de imágenes del navegador (img.decode).
 * Safari/iOS aplica la orientación EXIF al presentar la imagen; al volver a
 * codificarla en canvas, los píxeles quedan físicamente orientados y sin EXIF.
 * Si la normalización falla, no se devuelve silenciosamente el original.
 */
async function normalizeWithImageElement(
  file: File,
  max: number,
  quality: number,
  flip: boolean,
): Promise<File> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = objectUrl;
    await image.decode();

    const { width, height } = targetSize(image.naturalWidth, image.naturalHeight, max);
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("No se pudo preparar la fotografía.");
    drawOriented(ctx, image, width, height, flip);

    let blob = await canvasBlob(canvas, "image/webp", quality);
    if (!blob || blob.type !== "image/webp") {
      blob = await canvasBlob(canvas, "image/jpeg", 0.92);
    }
    if (!blob) throw new Error("El navegador no pudo procesar la fotografía.");

    const extension = blob.type === "image/jpeg" ? "jpg" : "webp";
    const name = file.name.replace(/\.[^.]+$/, "") + "." + extension;
    return new File([blob], name, { type: blob.type, lastModified: Date.now() });
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

/** Reduce imágenes grandes aunque pesen poco; conserva GIF animados. */
export async function compressImage(
  file: File,
  max = MAX_SIDE,
  quality = WEBP_QUALITY,
  normalizeOrientation = false,
): Promise<File> {
  if (file.type === "image/gif") return file;
  const flip = await isFrontCameraPhoto(file);
  if (normalizeOrientation) {
    try {
      return await normalizeWithImageElement(file, max, quality, flip);
    } catch (e) {
      // Si el navegador no decodifica la imagen así, se intenta la vía por bitmap.
      if (typeof createImageBitmap === "undefined") throw e;
    }
  }
  if (typeof createImageBitmap === "undefined" || typeof document === "undefined") return file;

  let bitmap: ImageBitmap | undefined;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
    const { width, height } = targetSize(bitmap.width, bitmap.height, max);
    if (!flip && width === bitmap.width && height === bitmap.height && file.size <= 300 * 1024)
      return file;

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) return file;
    drawOriented(ctx, bitmap, width, height, flip);

    let blob = await canvasBlob(canvas, "image/webp", quality);
    if (!blob || blob.type !== "image/webp") {
      blob = await canvasBlob(canvas, "image/jpeg", 0.82);
    }
    if (!blob || (!flip && blob.size >= file.size)) return file;
    const extension = blob.type === "image/jpeg" ? "jpg" : "webp";
    const name = file.name.replace(/\.[^.]+$/, "") + "." + extension;
    return new File([blob], name, { type: blob.type, lastModified: Date.now() });
  } finally {
    bitmap?.close();
  }
}
