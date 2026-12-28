import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Camera, Check, ImagePlus, RefreshCw, SwitchCamera, X } from "lucide-react";

export function MobileCameraBridge() {
  const [target, setTarget] = useState<HTMLInputElement | null>(null);
  const [facing, setFacing] = useState<"user" | "environment">("user");
  const [cameraError, setCameraError] = useState("");
  const [captured, setCaptured] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState("");
  const [stream, setStream] = useState<MediaStream | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const requestId = useRef(0);
  const bypassRef = useRef<HTMLInputElement | null>(null);

  // Request permission directly from the user's tap. Safari is stricter when
  // getUserMedia is deferred to an effect after the click has completed.
  const startCamera = useCallback(async (nextFacing: "user" | "environment") => {
    const id = ++requestId.current;
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    setStream(null);
    setFacing(nextFacing);
    setCameraError("");
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError("Este navegador no permite acceder a la cámara. Puedes elegir una foto de tu galería.");
      return;
    }
    try {
      const nextStream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: {
          facingMode: { ideal: nextFacing },
          width: { ideal: 1920 },
          height: { ideal: 1080 },
        },
      });
      if (id !== requestId.current) {
        nextStream.getTracks().forEach((track) => track.stop());
        return;
      }
      streamRef.current = nextStream;
      setStream(nextStream);
    } catch {
      if (id === requestId.current) {
        setCameraError("No se pudo abrir la cámara. Comprueba el permiso del navegador o elige una foto de tu galería.");
      }
    }
  }, []);

  useEffect(() => {
    const onInputClick = (event: MouseEvent) => {
      const input = event.target;
      if (!(input instanceof HTMLInputElement) || input.type !== "file") return;
      const acceptsImages = input.accept
        .split(",")
        .some((type) => type.trim().toLowerCase().startsWith("image/"));
      if (!acceptsImages || input.disabled) return;
      if (!window.matchMedia("(max-width: 767px)").matches) return;
      if (bypassRef.current === input) {
        bypassRef.current = null;
        return;
      }
      event.preventDefault();
      event.stopPropagation();
      event.stopImmediatePropagation();
      setTarget(input);
      setCaptured(null);
      setCameraError("");
      void startCamera("user");
    };
    document.addEventListener("click", onInputClick, true);
    return () => document.removeEventListener("click", onInputClick, true);
  }, [startCamera]);

  useEffect(() => {
    if (!videoRef.current || !stream) return;
    videoRef.current.srcObject = stream;
    void videoRef.current.play().catch(() => undefined);
    return () => {
      if (videoRef.current) videoRef.current.srcObject = null;
    };
  }, [stream]);

  useEffect(() => () => {
    requestId.current += 1;
    streamRef.current?.getTracks().forEach((track) => track.stop());
  }, []);

  useEffect(() => () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
  }, [previewUrl]);

  function close() {
    requestId.current += 1;
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    setStream(null);
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewUrl("");
    setCaptured(null);
    setCameraError("");
    setTarget(null);
  }

  function takePhoto() {
    const video = videoRef.current;
    if (!video || !target || !video.videoWidth || !video.videoHeight) return;
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const context = canvas.getContext("2d");
    if (!context) {
      setCameraError("No se pudo preparar la fotografía. Inténtalo otra vez.");
      return;
    }
    // Mirror only the live preview, never the saved selfie.
    context.drawImage(video, 0, 0, canvas.width, canvas.height);
    canvas.toBlob((blob) => {
      if (!blob) {
        setCameraError("No se pudo capturar la fotografía.");
        return;
      }
      const file = new File([blob], `ninefold-${Date.now()}.jpg`, {
        type: "image/jpeg",
        lastModified: Date.now(),
      });
      setCaptured(file);
      setPreviewUrl(URL.createObjectURL(blob));
      requestId.current += 1;
      streamRef.current?.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
      setStream(null);
    }, "image/jpeg", 0.94);
  }

  function usePhoto() {
    if (!target || !captured) return;
    try {
      const transfer = new DataTransfer();
      transfer.items.add(captured);
      target.files = transfer.files;
      target.dispatchEvent(new Event("change", { bubbles: true }));
      close();
    } catch {
      setCameraError("No se pudo adjuntar la foto. Elige una imagen de tu galería.");
    }
  }

  function chooseGallery() {
    if (!target) return;
    const input = target;
    close();
    bypassRef.current = input;
    input.click();
  }

  if (!target || typeof document === "undefined") return null;

  const buttonStyle = {
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    gap: 9,
    minHeight: 48,
    padding: "0 18px",
    border: "1px solid #ffffff38",
    borderRadius: 999,
    background: "#ffffff18",
    color: "#fff",
    fontSize: 14,
    fontWeight: 700,
  } as const;

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Cámara de Ninefold"
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 20000,
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        background: "#050505",
        color: "#fff",
        padding: "max(18px, env(safe-area-inset-top)) 18px max(18px, env(safe-area-inset-bottom))",
        fontFamily: "inherit",
      }}
    >
      <header style={{ display: "flex", alignItems: "center", justifyContent: "space-between", minHeight: 48 }}>
        <button type="button" aria-label="Cerrar cámara" onClick={close} style={{ ...buttonStyle, width: 48, padding: 0 }}>
          <X size={21} />
        </button>
        <strong style={{ fontSize: 13, letterSpacing: ".12em" }}>NINEFOLD CAMERA</strong>
        <button
          type="button"
          aria-label="Cambiar cámara"
          onClick={() => void startCamera(facing === "user" ? "environment" : "user")}
          style={{ ...buttonStyle, width: 48, padding: 0 }}
        >
          <SwitchCamera size={21} />
        </button>
      </header>

      <div style={{ position: "relative", display: "grid", placeItems: "center", flex: 1, minHeight: 0, margin: "14px 0", overflow: "hidden", borderRadius: 24, background: "#111" }}>
        {captured && previewUrl ? (
          <img src={previewUrl} alt="Foto capturada" style={{ width: "100%", height: "100%", objectFit: "contain" }} />
        ) : (
          <video
            ref={videoRef}
            autoPlay
            muted
            playsInline
            style={{
              width: "100%",
              height: "100%",
              objectFit: "cover",
              transform: facing === "user" ? "scaleX(-1)" : "none",
            }}
          />
        )}
        {cameraError && (
          <div role="alert" style={{ position: "absolute", inset: "auto 14px 14px", padding: 14, borderRadius: 14, background: "#292929", color: "#fff", fontSize: 13, lineHeight: 1.45 }}>
            {cameraError}
          </div>
        )}
      </div>

      <footer style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 12, minHeight: 78 }}>
        {captured ? (
          <>
            <button type="button" onClick={() => { if (previewUrl) URL.revokeObjectURL(previewUrl); setPreviewUrl(""); setCaptured(null); void startCamera(facing); }} style={buttonStyle}>
              <RefreshCw size={17} /> REPETIR
            </button>
            <button type="button" onClick={usePhoto} style={{ ...buttonStyle, background: "#f5d90a", color: "#111", borderColor: "#f5d90a" }}>
              <Check size={18} /> USAR FOTO
            </button>
          </>
        ) : (
          <>
            <button type="button" onClick={chooseGallery} style={buttonStyle}>
              <ImagePlus size={18} /> GALERÍA
            </button>
            <button
              type="button"
              aria-label="Hacer foto"
              onClick={takePhoto}
              disabled={Boolean(cameraError || !stream)}
              style={{
                display: "grid",
                placeItems: "center",
                width: 72,
                height: 72,
                border: "5px solid #ffffff",
                borderRadius: "50%",
                background: "#fff",
                color: "#111",
                opacity: cameraError || !stream ? .45 : 1,
              }}
            >
              <Camera size={25} />
            </button>
          </>
        )}
      </footer>
    </div>,
    document.body,
  );
}
