import { useEffect, useState } from "react";
import { storeIsOpen } from "@/lib/tienda";
import { Link } from "@tanstack/react-router";
import { Bot, CalendarCheck, DoorClosed, Flame, Sparkles } from "lucide-react";

const KEY = "helvetica-actualizacion-loca-v1";
const OPEN_KEY = "helvetica-tienda-abierta-v1";

const ITEMS = [
  {
    icon: Flame,
    title: "Tienda de rachas",
    text: "Se abrirá pronto. Al desbloquear rachas de más de 10 días se podrán obtener beneficios exclusivos de Helvetica.",
    full: "La tienda de rachas se abrirá pronto, al desbloquear rachas de más de 10 días se podrá obtener de beneficios exclusivos de Helvetica.",
  },
  {
    icon: Bot,
    title: "Hat, el chat de IA de Helvetica",
    text: "Trabajará todos tus módulos y dudas a partir de 2027.",
    full: "Hat, el chat de IA de Helvetica, trabajará todos tus módulos y dudas a partir de 2027.",
  },
  {
    icon: CalendarCheck,
    title: "Summary de diciembre",
    text: "Se adelanta al 22 de diciembre, pudiendo publicar tus estadísticas de racha y dumps del mes.",
    full: "El Summary de Diciembre se adelanta al 22 de diciembre, pudiendo publicar tus estadísticas de racha y dumps del mes.",
  },
];

/** Pop-up de la actualización: sale una vez por persona y dispositivo, después del aviso de bienvenida. */
export function UpdatePopup({ userId, name }: { userId: string; name: string }) {
  const [open, setOpen] = useState(false);
  const [storeOpen, setStoreOpen] = useState(() => storeIsOpen());
  const key = storeOpen ? OPEN_KEY : KEY;
  useEffect(() => {
    if (storeOpen) return;
    const t = setInterval(() => storeIsOpen() && setStoreOpen(true), 1000);
    return () => clearInterval(t);
  }, [storeOpen]);
  useEffect(() => {
    try {
      setOpen(!localStorage.getItem(`${key}:${userId}`));
    } catch {
      setOpen(true);
    }
  }, [userId, key]);

  function close() {
    try {
      localStorage.setItem(`${key}:${userId}`, "1");
    } catch {
      /* volverá a salir */
    }
    setOpen(false);
  }

  if (!open) return null;
  if (storeOpen)
    return (
      <div className="modal-backdrop welcome-backdrop update-backdrop" onClick={close}>
        <section
          className="welcome-popup update-popup"
          role="dialog"
          aria-modal="true"
          aria-labelledby="open-title"
          onClick={(event) => event.stopPropagation()}
        >
          <span className="welcome-badge static" aria-hidden="true">
            <Flame size={26} />
          </span>
          <h2 id="open-title">¡La tienda ya está abierta!</h2>
          <p className="update-lead">
            <strong>{name}</strong>, la tienda de rachas está disponible. Llega a 5, 8, 10… hasta 30
            días de racha y desbloquea funciones exclusivas de Helvetica.
          </p>
          <Link to="/tienda" className="primary-button update-store" onClick={close}>
            <DoorClosed size={16} /> ENTRAR A LA TIENDA
          </Link>
          <button type="button" className="secondary-button" onClick={close}>
            CERRAR
          </button>
        </section>
      </div>
    );
  return (
    <div className="modal-backdrop welcome-backdrop update-backdrop" onClick={close}>
      <section
        className="welcome-popup update-popup"
        role="dialog"
        aria-modal="true"
        aria-labelledby="update-title"
        onClick={(event) => event.stopPropagation()}
      >
        <span className="welcome-badge static" aria-hidden="true">
          <Sparkles size={26} />
        </span>
        <h2 id="update-title">Actualización loca</h2>
        <p className="update-lead">
          <strong>{name}</strong>, ¡prepárate para acabar 2026 por todo lo alto!
        </p>
        <ul className="update-list">
          {ITEMS.map((item) => (
            <li key={item.title}>
              <item.icon size={18} aria-hidden="true" />
              <span>{item.full}</span>
            </li>
          ))}
        </ul>
        <Link to="/tienda" className="primary-button update-store" onClick={close}>
          <DoorClosed size={16} /> IR A LA TIENDA
        </Link>
        <button type="button" className="secondary-button" onClick={close}>
          CERRAR
        </button>
      </section>
    </div>
  );
}
