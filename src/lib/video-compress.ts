/** Comprime un vídeo en el navegador (canvas + MediaRecorder). Sin dependencias. */
export const VIDEO_TARGET_MAX_BYTES = 40 * 1024 * 1024;
const SKIP_BELOW_BYTES = 6 * 1024 * 1024;
const MAX_SECONDS = 120;
const MAX_SIDE = 720;

function pickMime(): { mime: string; ext: string } | null {
  if (typeof MediaRecorder === "undefined") return null;
  const options: [string, string][] = [
    ["video/mp4;codecs=avc1.42E01E,mp4a.40.2", "mp4"],
    ["video/mp4", "mp4"],
    ["video/webm;codecs=vp9,opus", "webm"],
    ["video/webm;codecs=vp8,opus", "webm"],
    ["video/webm", "webm"],
  ];
  for (const [mime, ext] of options) if (MediaRecorder.isTypeSupported(mime)) return { mime, ext };
  return null;
}

export type CompressResult = { file: File; compressed: boolean };

export async function compressVideo(
  input: File,
  onProgress?: (ratio: number) => void,
): Promise<CompressResult> {
  const fmt = pickMime();
  const isMp4 = /mp4|m4v/.test(input.type);
  if (input.size <= SKIP_BELOW_BYTES && (isMp4 || input.type === "video/webm")) {
    return { file: input, compressed: false };
  }
  if (!fmt) {
    if (input.size <= VIDEO_TARGET_MAX_BYTES) return { file: input, compressed: false };
    throw new Error("Tu navegador no puede comprimir vídeos. Usa Chrome o Safari actualizado.");
  }

  const url = URL.createObjectURL(input);
  const video = document.createElement("video");
  video.src = url;
  video.playsInline = true;
  video.preload = "auto";
  video.crossOrigin = "anonymous";
  try {
    await new Promise<void>((res, rej) => {
      video.onloadedmetadata = () => res();
      video.onerror = () => rej(new Error("No se pudo leer el vídeo (formato no compatible)."));
    });
    const duration = video.duration;
    if (!Number.isFinite(duration) || duration <= 0)
      throw new Error("No se pudo leer la duración del vídeo.");
    if (duration > MAX_SECONDS)
      throw new Error(`El vídeo dura más de ${MAX_SECONDS / 60} minutos.`);

    const scale = Math.min(1, MAX_SIDE / Math.max(video.videoWidth, video.videoHeight));
    const w = Math.max(2, Math.round((video.videoWidth * scale) / 2) * 2);
    const h = Math.max(2, Math.round((video.videoHeight * scale) / 2) * 2);
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("No se pudo preparar la compresión.");

    const stream = canvas.captureStream(30);
    let audioCtx: AudioContext | null = null;
    try {
      const AC =
        window.AudioContext ??
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      audioCtx = new AC();
      const src = audioCtx.createMediaElementSource(video);
      const dest = audioCtx.createMediaStreamDestination();
      src.connect(dest);
      dest.stream.getAudioTracks().forEach((t) => stream.addTrack(t));
    } catch {
      video.muted = true; // sin audio antes que fallar
    }

    // 1,6 Mbps de vídeo cabe de sobra en 40 MB para 120 s
    const recorder = new MediaRecorder(stream, {
      mimeType: fmt.mime,
      videoBitsPerSecond: 1_600_000,
      audioBitsPerSecond: 96_000,
    });
    const chunks: Blob[] = [];
    recorder.ondataavailable = (e) => e.data.size > 0 && chunks.push(e.data);
    const done = new Promise<void>((res, rej) => {
      recorder.onstop = () => res();
      recorder.onerror = () => rej(new Error("Falló la compresión del vídeo."));
    });

    let raf = 0;
    const draw = () => {
      ctx.drawImage(video, 0, 0, w, h);
      onProgress?.(Math.min(1, video.currentTime / duration));
      if (!video.ended) raf = requestAnimationFrame(draw);
    };
    recorder.start(500);
    try {
      await video.play();
    } catch {
      video.muted = true;
      await video.play();
    }
    draw();
    await new Promise<void>((res) => (video.onended = () => res()));
    cancelAnimationFrame(raf);
    ctx.drawImage(video, 0, 0, w, h);
    recorder.stop();
    await done;
    void audioCtx?.close();

    const blob = new Blob(chunks, { type: fmt.mime.split(";")[0] ?? "video/mp4" });
    if (blob.size === 0) throw new Error("La compresión no produjo ningún vídeo.");
    if (blob.size >= input.size && input.size <= VIDEO_TARGET_MAX_BYTES && isMp4) {
      return { file: input, compressed: false };
    }
    const name = input.name.replace(/\.[^.]+$/, "") || "video";
    return { file: new File([blob], `${name}.${fmt.ext}`, { type: blob.type }), compressed: true };
  } finally {
    URL.revokeObjectURL(url);
  }
}
