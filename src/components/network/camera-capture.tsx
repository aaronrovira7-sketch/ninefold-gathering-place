import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Check, RefreshCw, RotateCcw, X } from "lucide-react";

type Facing = "user" | "environment";

/** Cámara propia de Helvetica: vista previa en espejo (frontal) pero la foto guardada sale al derecho. */
export function CameraCapture({
  onCapture,
  onClose,
}: {
  onCapture: (file: File) => void;
  onClose: () => void;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [facing, setFacing] = useState<Facing>("user");
  const [error, setError] = useState("");
  const [shot, setShot] = useState<{ blob: Blob; url: string } | null>(null);

  const stop = useCallback(() => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
  }, []);

  useEffect(() => {
    if (shot) return;
    let cancelled = false;
    setError("");
    (async () => {
      if (!navigator.mediaDevices?.getUserMedia) {
        setError("Este navegador no permite usar la cámara aquí. Elige una foto de la galería.");
        return;
      }
      try {
        stop();
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: facing }, width: { ideal: 1920 }, height: { ideal: 1920 } },
          audio: false,
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        const v = videoRef.current;
        if (v) {
          v.srcObject = stream;
          await v.play().catch(() => undefined);
        }
      } catch {
        setError(
          "No hay permiso para usar la cámara. Actívalo en los ajustes del navegador o elige una foto de la galería.",
        );
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [facing, shot, stop]);

  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
      stop();
    };
  }, [stop]);

  useEffect(() => () => void (shot && URL.revokeObjectURL(shot.url)), [shot]);

  function snap() {
    const v = videoRef.current;
    if (!v || !v.videoWidth) return;
    const canvas = document.createElement("canvas");
    canvas.width = v.videoWidth;
    canvas.height = v.videoHeight;
    canvas.getContext("2d")?.drawImage(v, 0, 0); // sin espejo: la foto sale como la vería otra persona
    canvas.toBlob(
      (blob) => {
        if (!blob) return;
        stop();
        setShot({ blob, url: URL.createObjectURL(blob) });
      },
      "image/jpeg",
      0.92,
    );
  }

  const mirrored = facing === "user";
  return createPortal(
    <div className="hcam" role="dialog" aria-modal="true" aria-label="Cámara">
      <button type="button" className="hcam-close" aria-label="Cerrar cámara" onClick={onClose}>
        <X size={22} />
      </button>
      {error ? (
        <p className="hcam-error">{error}</p>
      ) : shot ? (
        <img className="hcam-view" src={shot.url} alt="Foto tomada" />
      ) : (
        <video
          ref={videoRef}
          className="hcam-view"
          data-mirror={mirrored || undefined}
          playsInline
          muted
          autoPlay
        />
      )}
      <div className="hcam-bar">
        {shot ? (
          <>
            <button
              type="button"
              className="hcam-side"
              aria-label="Repetir"
              onClick={() => setShot(null)}
            >
              <RotateCcw size={22} />
            </button>
            <button
              type="button"
              className="hcam-shutter hcam-ok"
              aria-label="Usar foto"
              onClick={() =>
                onCapture(
                  new File([shot.blob], `helvetica-${Date.now()}.jpg`, { type: "image/jpeg" }),
                )
              }
            >
              <Check size={30} />
            </button>
            <span className="hcam-side" aria-hidden="true" />
          </>
        ) : (
          <>
            <span className="hcam-side" aria-hidden="true" />
            <button
              type="button"
              className="hcam-shutter"
              aria-label="Hacer foto"
              onClick={snap}
              disabled={Boolean(error)}
            />
            <button
              type="button"
              className="hcam-side"
              aria-label="Cambiar de cámara"
              onClick={() => setFacing((f) => (f === "user" ? "environment" : "user"))}
            >
              <RefreshCw size={22} />
            </button>
          </>
        )}
      </div>
    </div>,
    document.body,
  );
}
