import { PawPrint, Sparkles } from "lucide-react";

/** Presentación fija de Arial: ya no hay elecciones, votos ni propuestas. */
export function MascotaPage() {
  return (
    <section className="mascota-identity" aria-label="Presentación de Arial">
      <div className="mascota-identity-mark"><PawPrint size={22} /></div>
      <div className="mascota-identity-copy">
        <small>HELVETICA ORIGINAL</small>
        <h2>ARIAL</h2>
        <p>¡La mascota de Helvetica!</p>
      </div>
      <Sparkles className="mascota-identity-spark" size={20} aria-hidden="true" />
    </section>
  );
}
