import { useEffect, useState } from "react";

const KEY = "helvetica-aviso-puteamiento-v1";

/** Aviso que sale la primera vez que cada persona entra (se recuerda en este dispositivo). */
export function WelcomePopup({ userId, name }: { userId: string; name: string }) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    try {
      if (!localStorage.getItem(`${KEY}:${userId}`)) setOpen(true);
    } catch {
      setOpen(true);
    }
  }, [userId]);

  function close() {
    try {
      localStorage.setItem(`${KEY}:${userId}`, "1");
    } catch {
      /* sin almacenamiento: volverá a salir */
    }
    setOpen(false);
  }

  if (!open) return null;
  return (
    <div className="modal-backdrop welcome-backdrop" onClick={close}>
      <section
        className="welcome-popup"
        role="dialog"
        aria-modal="true"
        aria-labelledby="welcome-title"
        onClick={(event) => event.stopPropagation()}
      >
        <span className="welcome-badge" aria-hidden="true">
          H
        </span>
        <h2 id="welcome-title">Aviso del círculo</h2>
        <p>
          <strong>{name}</strong>, Ángeles e Isa tienen puteamiento leve. Es hora de putear, pero no
          os paséis. Reuniros todo el círculo y decidir qué hacer a las faltonas.
        </p>
        <button type="button" className="primary-button" autoFocus onClick={close}>
          ENTENDIDO
        </button>
      </section>
    </div>
  );
}
