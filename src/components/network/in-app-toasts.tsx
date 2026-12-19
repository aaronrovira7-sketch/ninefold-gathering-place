import { useEffect, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { Bell } from "lucide-react";

type Toast = { id: number; title: string; body: string; url: string; alarm?: boolean };

/** Avisos dentro de la app: salen arriba cuando llega una notificación con la app abierta. */
export function InAppToasts() {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const navigate = useNavigate();
  useEffect(() => {
    const onToast = (e: Event) => {
      const d = (e as CustomEvent<{ title: string; body: string; url: string; alarm?: boolean }>)
        .detail;
      const id = Date.now() + Math.random();
      setToasts((t) => [...t.slice(-2), { id, ...d }]);
      setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 5500);
    };
    window.addEventListener("helvetica-toast", onToast);
    return () => window.removeEventListener("helvetica-toast", onToast);
  }, []);
  if (!toasts.length) return null;
  return (
    <div className="in-app-toasts" role="status" aria-live="polite">
      {toasts.map((t) => (
        <button
          key={t.id}
          type="button"
          className={`in-app-toast${t.alarm ? " alarm" : ""}`}
          onClick={() => {
            setToasts((all) => all.filter((x) => x.id !== t.id));
            void navigate({ to: t.url as "/home" });
          }}
        >
          <Bell size={16} aria-hidden="true" />
          <span>
            <b>{t.title}</b>
            {t.body}
          </span>
        </button>
      ))}
    </div>
  );
}
