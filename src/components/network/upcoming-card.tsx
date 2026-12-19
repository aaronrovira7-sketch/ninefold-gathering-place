import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { DoorOpen, Flame, PawPrint } from "lucide-react";
import { STORE_ITEMS, storeIsOpen } from "@/lib/tienda";
import { useNetwork } from "./shell";

/** Recordatorio en INICIO: la tienda y las funciones que se desbloquean con la racha. */
export function UpcomingCard({ compact = false }: { compact?: boolean }) {
  const n = useNetwork();
  const [open, setOpen] = useState(() => storeIsOpen());
  useEffect(() => {
    if (open) return;
    const t = setInterval(() => storeIsOpen() && setOpen(true), 1000);
    return () => clearInterval(t);
  }, [open]);
  const streak = n.streaks[n.user.id] ?? 0;
  const soon = STORE_ITEMS.filter((i) => !i.live).slice(0, 5);
  if (compact)
    return (
      <>
        <Link to="/mascota" className="upcoming-chip">
          <PawPrint size={15} aria-hidden="true" />
          <span>
            Elecciones: nombre de la mascota
            <small> · cierran el 22</small>
          </span>
        </Link>
        <Link to="/tienda" className="upcoming-chip">
          <Flame size={15} aria-hidden="true" />
          <span>
            {open ? "Tienda de rachas abierta" : "Esta noche abre la tienda"}
            <small>
              {" "}
              · {streak} {streak === 1 ? "día" : "días"} de racha
            </small>
          </span>
          <DoorOpen size={15} aria-hidden="true" />
        </Link>
      </>
    );
  return (
    <section className="upcoming panel" aria-label="Próximas funciones">
      <header>
        <Flame size={16} aria-hidden="true" />
        <h2>{open ? "Tienda de rachas abierta" : "Esta noche abre la tienda"}</h2>
      </header>
      <ul>
        {soon.map((i) => (
          <li key={i.id} data-ok={streak >= i.days || undefined}>
            <b>{i.days}</b> {i.name}
          </li>
        ))}
        <li className="upcoming-more">
          …y {STORE_ITEMS.length - soon.length} más · Hat llega en 2027
        </li>
      </ul>
      <Link to="/tienda" className="primary-button compact">
        <DoorOpen size={14} /> {open ? "ENTRAR A LA TIENDA" : "VER LA TIENDA · 23:00"}
      </Link>
    </section>
  );
}
