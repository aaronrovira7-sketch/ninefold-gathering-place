import { Flower2, Sparkles } from "lucide-react";

/** Memorial fijo de Pito tras su fallecimiento. */
export function MascotaPage() {
  return (
    <section className="mascota-identity" aria-label="Memorial de Pito">
      <div className="mascota-identity-mark"><Flower2 size={22} /></div>
      <div className="mascota-identity-copy">
        <small>EN MEMORIA DE</small>
        <h2>PITO</h2>
        <p>Descansa en paz. Deja una rosa en su tumba.</p>
      </div>
      <Sparkles className="mascota-identity-spark" size={20} aria-hidden="true" />
    </section>
  );
}
