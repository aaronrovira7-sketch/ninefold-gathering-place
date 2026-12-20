import { useEffect, useState } from "react";
import { Sparkles } from "lucide-react";
import { useNetwork } from "./shell";

const KEY = "helvetica-icono-v2";

/** Aviso único para quien tiene la app instalada: el icono nuevo solo se aplica al reinstalar (iPhone) o solo (Android). */
export function IconPopup() {
  const n = useNetwork();
  const [open, setOpen] = useState(false);
  const [ios, setIos] = useState(false);
  useEffect(() => {
    try {
      const nav = navigator as Navigator & { standalone?: boolean };
      const installed =
        window.matchMedia("(display-mode: standalone)").matches || nav.standalone === true;
      if (!installed || localStorage.getItem(`${KEY}:${n.user.id}`)) return;
      setIos(/iphone|ipad|ipod/i.test(navigator.userAgent));
      setOpen(true);
    } catch {
      /* ignorar */
    }
  }, [n.user.id]);
  if (!open) return null;
  const close = () => {
    try {
      localStorage.setItem(`${KEY}:${n.user.id}`, "1");
    } catch {
      /* ignorar */
    }
    setOpen(false);
  };
  return (
    <div className="modal-backdrop welcome-backdrop update-backdrop" onClick={close}>
      <section
        className="welcome-popup update-popup"
        role="dialog"
        aria-modal="true"
        aria-labelledby="icon-title"
        onClick={(e) => e.stopPropagation()}
      >
        <img
          src="/app-icon-v2-192.png"
          alt=""
          width={96}
          height={96}
          style={{ borderRadius: 22 }}
        />
        <h2 id="icon-title">
          <Sparkles size={18} aria-hidden="true" /> ¡Icono nuevo!
        </h2>
        <p className="update-lead">
          {ios ? (
            <>
              En iPhone el icono no se cambia solo. Para verlo:{" "}
              <strong>borra Helvetica de tu pantalla de inicio</strong>, ábrela en Safari y pulsa
              Compartir → <strong>Añadir a pantalla de inicio</strong>.
            </>
          ) : (
            <>
              Android lo actualiza solo en unas horas. Si no cambia, desinstala y vuelve a instalar
              la app desde el navegador.
            </>
          )}
        </p>
        <button type="button" className="primary-button" onClick={close}>
          ENTENDIDO
        </button>
      </section>
    </div>
  );
}
