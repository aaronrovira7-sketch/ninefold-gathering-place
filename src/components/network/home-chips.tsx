import { Link } from "@tanstack/react-router";
import { DoorOpen, PawPrint } from "lucide-react";
import { mascotClosed } from "@/lib/mascot";
import { storeIsOpen } from "@/lib/tienda";
import { DropPill } from "./drop";
import { useNetwork } from "./shell";

/** Fila de accesos del inicio: caída, elecciones y tienda en pastillas que se deslizan. */
export function HomeChips() {
  const n = useNetwork();
  const streak = n.streaks[n.user.id] ?? 0;
  return (
    <div className="home-chips" role="list">
      <DropPill />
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
