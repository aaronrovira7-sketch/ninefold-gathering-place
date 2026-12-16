import { useCallback, useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Camera, RefreshCw, Send, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { FILTERS, drawFilter, geometry, type FaceGeo, type FilterId } from "@/lib/face-filters";
import { haptic } from "@/lib/motion";
import { useNetwork } from "./shell";

const WASM = "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm";
const MODEL =
  "https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task";

type Landmarker = {
  detectForVideo: (
    v: HTMLVideoElement,
    t: number,
  ) => { faceLandmarks: { x: number; y: number }[][] };
  close: () => void;
};

async function loadLandmarker(): Promise<Landmarker> {
  const { FaceLandmarker, FilesetResolver } = await import("@mediapipe/tasks-vision");
  const fileset = await FilesetResolver.forVisionTasks(WASM);
  const make = (delegate: "GPU" | "CPU") =>
    FaceLandmarker.createFromOptions(fileset, {
      baseOptions: { modelAssetPath: MODEL, delegate },
      runningMode: "VIDEO",
      numFaces: 1,
    });
  try {
    return (await make("GPU")) as unknown as Landmarker;
  } catch {
    return (await make("CPU")) as unknown as Landmarker;
  }
}

/** Cámara a pantalla completa con filtros de cara. Sube la foto como instantánea (caduca a las 12 h). */
export function SnapCamera({ onClose }: { onClose: () => void }) {
  const n = useNetwork();
  const qc = useQueryClient();
  const video = useRef<HTMLVideoElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const filterRef = useRef<FilterId>("none");
  const landmarker = useRef<Landmarker | null>(null);
  const geo = useRef<FaceGeo | null>(null);
  const [filter, setFilter] = useState<FilterId>("none");
  const [facing, setFacing] = useState<"user" | "environment">("user");
  const [status, setStatus] = useState<"cam" | "ai" | "ready" | "error">("cam");
  const [error, setError] = useState("");
  const [shot, setShot] = useState<{ blob: Blob; url: string } | null>(null);
  const [sending, setSending] = useState(false);

  filterRef.current = filter;

  // Cámara
  useEffect(() => {
    let stream: MediaStream | null = null;
    let cancelled = false;
    setStatus("cam");
    navigator.mediaDevices
      ?.getUserMedia({
        video: { facingMode: facing, width: { ideal: 1080 }, height: { ideal: 1440 } },
        audio: false,
      })
      .then(async (s) => {
        if (cancelled) return s.getTracks().forEach((t) => t.stop());
        stream = s;
        const v = video.current;
        if (!v) return;
        v.srcObject = s;
        await v.play();
        setStatus((cur) => (landmarker.current ? "ready" : cur === "error" ? cur : "ai"));
      })
      .catch(() => {
        setError("No se pudo abrir la cámara. Revisa los permisos del navegador.");
        setStatus("error");
      });
    return () => {
      cancelled = true;
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, [facing]);

  // Modelo de cara (se descarga una vez; si falla, la cámara sigue sin filtros)
  useEffect(() => {
    let dead = false;
    loadLandmarker()
      .then((lm) => {
        if (dead) return lm.close();
        landmarker.current = lm;
        setStatus((s) => (s === "error" ? s : "ready"));
      })
      .catch(() => {
        if (!dead) setError("Los filtros no han podido cargar. Puedes hacer la foto sin filtro.");
      });
    return () => {
      dead = true;
      landmarker.current?.close();
      landmarker.current = null;
    };
  }, []);

  // Bucle de dibujo
  useEffect(() => {
    let raf = 0;
    let last = -1;
    const loop = (time: number) => {
      raf = requestAnimationFrame(loop);
      const v = video.current;
      const c = canvas.current;
      if (!v || !c || v.readyState < 2 || shot) return;
      if (c.width !== v.videoWidth) {
        c.width = v.videoWidth;
        c.height = v.videoHeight;
      }
      const ctx = c.getContext("2d");
      if (!ctx) return;
      const mirror = facing === "user";
      ctx.save();
      if (mirror) {
        ctx.translate(c.width, 0);
        ctx.scale(-1, 1);
      }
      ctx.drawImage(v, 0, 0, c.width, c.height);
      ctx.restore();
      if (filterRef.current !== "none" && landmarker.current && v.currentTime !== last) {
        last = v.currentTime;
        try {
          const res = landmarker.current.detectForVideo(v, time);
          const lm = res.faceLandmarks[0];
          const g = lm ? geometry(lm, c.width, c.height, mirror) : null;
          geo.current = g ?? null;
        } catch {
          /* fotograma sin datos */
        }
      }
      const g = geo.current;
      if (g && filterRef.current !== "none") drawFilter(ctx, filterRef.current, g, time);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [facing, shot]);

  const take = useCallback(() => {
    const c = canvas.current;
    if (!c) return;
    haptic([12, 30, 12]);
    c.toBlob(
      (blob) => {
        if (blob) setShot({ blob, url: URL.createObjectURL(blob) });
      },
      "image/jpeg",
      0.88,
    );
  }, []);

  useEffect(() => () => void (shot && URL.revokeObjectURL(shot.url)), [shot]);

  async function send() {
    if (!shot || sending) return;
    setSending(true);
    setError("");
    try {
      const path = `wall/${n.user.id}/snaps/${Date.now()}.jpg`;
      const up = await supabase.storage
        .from("network-media")
        .upload(path, shot.blob, { contentType: "image/jpeg", upsert: false });
      if (up.error) throw new Error("No se pudo subir la foto.");
      const { error: insertError } = await supabase
        .from("snaps")
        .insert({ image_path: path, filter });
      if (insertError) {
        await supabase.storage.from("network-media").remove([path]);
        throw new Error(
          insertError.message.includes("snaps")
            ? "Falta activar las instantáneas en la base de datos (migración 0012)."
            : insertError.message,
        );
      }
      haptic([10, 40, 10]);
      await qc.invalidateQueries({ queryKey: ["snaps"] });
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo enviar.");
      setSending(false);
    }
  }

  return (
    <div
      className="snap-camera"
      role="dialog"
      aria-modal="true"
      aria-label="Cámara de instantáneas"
    >
      <video ref={video} playsInline muted className="snap-video" />
      {shot ? (
        <img src={shot.url} alt="Tu instantánea" className="snap-canvas" />
      ) : (
        <canvas ref={canvas} className="snap-canvas" />
      )}

      <header className="snap-top">
        <button type="button" className="snap-round" aria-label="Cerrar" onClick={onClose}>
          <X size={22} />
        </button>
        {!shot && (
          <button
            type="button"
            className="snap-round"
            aria-label="Girar cámara"
            onClick={() => setFacing((f) => (f === "user" ? "environment" : "user"))}
          >
            <RefreshCw size={20} />
          </button>
        )}
      </header>

      {(status === "ai" || error) && !shot && (
        <p className="snap-hint">
          {error || "Cargando filtros… (la primera vez tarda unos segundos)"}
        </p>
      )}

      {shot ? (
        <footer className="snap-bottom">
          {error && <p className="snap-hint snap-hint-inline">{error}</p>}
          <div className="snap-confirm">
            <button type="button" className="secondary-button" onClick={() => setShot(null)}>
              REPETIR
            </button>
            <button type="button" className="primary-button" disabled={sending} onClick={send}>
              <Send size={16} /> {sending ? "ENVIANDO…" : "PUBLICAR 12 H"}
            </button>
          </div>
        </footer>
      ) : (
        <footer className="snap-bottom">
          <ul className="snap-filters" aria-label="Filtros de cara">
            {FILTERS.map((f) => (
              <li key={f.id}>
                <button
                  type="button"
                  className="snap-filter"
                  aria-pressed={filter === f.id}
                  disabled={f.id !== "none" && !landmarker.current}
                  onClick={() => {
                    haptic(6);
                    setFilter(f.id);
                  }}
                >
                  <span>{f.emoji}</span>
                  <small>{f.label}</small>
                </button>
              </li>
            ))}
          </ul>
          <button
            type="button"
            className="snap-shutter"
            aria-label="Hacer foto"
            disabled={status === "error"}
            onClick={take}
          >
            <Camera size={26} />
          </button>
        </footer>
      )}
    </div>
  );
}
