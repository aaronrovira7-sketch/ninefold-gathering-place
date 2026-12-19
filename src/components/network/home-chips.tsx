import { useEffect } from "react";
import { Link } from "@tanstack/react-router";
import { DoorOpen, PawPrint } from "lucide-react";
import { energyNow, moodOf, MOOD_TEXT } from "@/lib/pet";
import { storeIsOpen } from "@/lib/tienda";
import { useNetwork } from "./shell";
import { usePet } from "./pet";

/** Fila de accesos del inicio: la mascota viva y la tienda. */
export function HomeChips() {
  const n = useNetwork();
  const pet = usePet().data?.pet;
  const streak = n.streaks[n.user.id] ?? 0;
  const energy = pet ? energyNow(pet) : null;
  const mood = energy === null ? null : moodOf(energy);
  const urgent = mood === "hungry" || mood === "sick" || mood === "fainted";

  // Un aviso suave cuando la mascota necesita ayuda (como mucho cada 6 h)
  useEffect(() => {
    if (!urgent || energy === null) return;
    const key = `helvetica-pet-aviso:${n.user.id}`;
    try {
      const last = Number(localStorage.getItem(key) ?? 0);
      if (Date.now() - last < 6 * 3_600_000) return;
      localStorage.setItem(key, String(Date.now()));
    } catch {
      return;
    }
    window.dispatchEvent(
      new CustomEvent("helvetica-toast", {
        detail: {
          title: "TU MASCOTA",
          body:
            mood === "fainted"
              ? "Se ha desmayado. ¡Reanimadla!"
              : `Está al ${Math.round(energy)}%. Necesita comer.`,
          url: "/mascota",
        },
      }),
    );
  }, [urgent, energy, mood, n.user.id]);

  return (
    <div className="home-chips" role="list">
      <Link to="/mascota" className={`home-pill${urgent ? " live" : ""}`} role="listitem">
        <PawPrint size={15} aria-hidden="true" />
        <span>
          <b>Mascota</b>
          <small>
            {mood && energy !== null
              ? `${MOOD_TEXT[mood]} · ${Math.round(energy)}%`
              : "cuídala entre todos"}
          </small>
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
