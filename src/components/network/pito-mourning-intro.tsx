import { useEffect, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { Flower2, Skull } from "lucide-react";

const STORAGE_KEY = "helvetica-pito-mourning-v1";
const CULPRITS = ["Angie", "Sara", "Andrea", "Nirvana"] as const;

export function PitoMourningIntro() {
  const navigate = useNavigate();
  const [visible, setVisible] = useState(false);
  const [phase, setPhase] = useState(0);

  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      if (window.localStorage.getItem(STORAGE_KEY) === "seen") return;
    } catch {
      return;
    }
    setVisible(true);
    const t1 = window.setTimeout(() => setPhase(1), 1800);
    const t2 = window.setTimeout(() => setPhase(2), 4000);
    const t3 = window.setTimeout(() => setPhase(3), 6800);
    const t4 = window.setTimeout(() => setPhase(4), 9600);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearTimeout(t3);
      window.clearTimeout(t4);
    };
  }, []);

  if (!visible) return null;

  function finish(goToGrave: boolean) {
    try {
      window.localStorage.setItem(STORAGE_KEY, "seen");
    } catch {
      // Ignore storage errors
    }
    setVisible(false);
    if (goToGrave) {
      void navigate({ to: "/mascota" });
    }
  }

  return (
    <div
      className={`pito-mourning-overlay phase-${phase}`}
      role="alertdialog"
      aria-modal="true"
      aria-label="Luto por Pito"
    >
      <div className="pito-mourning-fog" aria-hidden="true" />
      <div className="pito-mourning-card">
        <div className="pito-mourning-icon" aria-hidden="true">
          <Skull size={48} />
        </div>
        <span className="pito-mourning-kicker">HELVETICA · LUTO OFICIAL</span>
        <h1 className="pito-mourning-title">PITO HA MUERTO</h1>

        {phase >= 1 && (
          <p className="pito-mourning-line">
            Nadie se va a librar de esto. Su corazón se ha parado en la oscuridad…
          </p>
        )}

        {phase >= 2 && (
          <div className="pito-mourning-blame">
            <small>NO LE HAN CUIDADO:</small>
            <div className="pito-culprits">
              {CULPRITS.map((name, i) => (
                <span key={name} style={{ animationDelay: `${i * 180}ms` }}>
                  {name}
                </span>
              ))}
            </div>
            <p className="pito-mourning-verdict">POR SU CULPA HA MUERTO.</p>
          </div>
        )}

        {phase >= 3 && (
          <div className="pito-mourning-mystery">
            <div className="pito-egg-silhouette" aria-hidden="true" />
            <p>
              …pero se oye algo bajo la tierra. Es posible que Pito haya{" "}
              <strong>cagado un huevo</strong>.
            </p>
          </div>
        )}

        {phase >= 4 ? (
          <div className="pito-mourning-actions">
            <button type="button" className="pet-rose-btn" onClick={() => finish(true)}>
              <Flower2 size={20} /> DEJAR UNA ROSA EN SU TUMBA
            </button>
            <button type="button" className="pito-mourning-enter" onClick={() => finish(false)}>
              ENTRAR EN HELVETICA
            </button>
          </div>
        ) : (
          <div className="pito-mourning-lock" aria-hidden="true">
            <span className="pito-mourning-bar" />
            <small>GUARDA UN MINUTO DE SILENCIO…</small>
          </div>
        )}
      </div>
    </div>
  );
}
