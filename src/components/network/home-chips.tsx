import { Link } from "@tanstack/react-router";
import { Ghost, DoorOpen, PawPrint } from "lucide-react";
import { mascotClosed } from "@/lib/mascot";
import { storeIsOpen } from "@/lib/tienda";
import { useNetwork } from "./shell";
import { useWhisperInbox } from "./susurros";

/** Fila de accesos del inicio: caída, elecciones y tienda en pastillas que se deslizan. */
export function HomeChips() {
  const n = useNetwork();
  const whispers = useWhisperInbox().data ?? [];
  const pending = whispers.filter((w) => !w.solved && w.tries < 3).length;
  const streak = n.streaks[n.user.id] ?? 0;
  return (
    <div className="home-chips" role="list">
      <Link to="/susurros" className={`home-pill${pending ? " live" : ""}`} role="listitem">
        <Ghost size={15} aria-hidden="true" />
        <span>
          <b>Susurros</b>
          <small>{pending ? `${pending} por descubrir` : "mensajes anónimos"}</small>
        </span>
      </Link>
      <Link to="/mascota" className="home-pill" role="listitem">
        <PawPrint size={15} aria-hidden="true" />
        <span>
          <b>Mascota</b>
          <small>{mascotClosed() ? "elecciones cerradas" : "vota · cierra el 22"}</small>
        </span>
      </Link>
      <Link to="/tienda" className="home-pill" role="listitem">
        <DoorOpen size={15} aria-hidden="true" />
        <span>
          <b>Tienda</b>
          <small>
            {storeIsOpen() ? "abierta" : "23:00"} · {streak} {streak === 1 ? "día" : "días"} de
            racha
          </small>
        </span>
      </Link>
    </div>
  );
}
