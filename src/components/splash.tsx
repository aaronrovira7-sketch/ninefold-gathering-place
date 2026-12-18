import { useEffect, useState } from "react";

/**
 * Intro de arranque en móvil (como al abrir Instagram): solo al abrir la app.
 * El script de <head> marca la sesión como ya vista, así que al volver desde segundo plano
 * o cambiar de pantalla no se repite. La animación es CSS pura (solo transform/opacidad, va por GPU)
 * y empieza antes de que cargue React. La salida espera a que la app esté lista.
 */
export const SPLASH_SCRIPT = `try{var d=document.documentElement;if(sessionStorage.getItem('hx-splash')){d.dataset.splash='off'}else{sessionStorage.setItem('hx-splash','1');d.dataset.splash='on'}}catch(e){document.documentElement.dataset.splash='on'}`;

/** Tiempo mínimo que se ve la intro, contado desde que se empezó a cargar la página. */
const MIN_MS = 2900;
const LETTERS = "HELVETICA".split("");
const DUST = Array.from({ length: 16 }, (_, i) => ({
  x: `${(i * 61 + 7) % 100}%`,
  size: `${2 + (i % 3)}px`,
  dur: `${3.2 + (i % 5) * 0.6}s`,
  delay: `${(i % 7) * 0.28}s`,
  drift: `${((i * 37) % 40) - 20}px`,
}));

export function Splash() {
  const [gone, setGone] = useState(false);
  useEffect(() => {
    const root = document.documentElement;
    if (root.dataset["splash"] === "off") {
      setGone(true);
      return;
    }
    // La app ya está hidratada: sale en cuanto se cumple el tiempo mínimo
    const wait = Math.max(0, MIN_MS - performance.now());
    const exit = setTimeout(() => {
      root.dataset["splashExit"] = "";
    }, wait);
    const remove = setTimeout(() => setGone(true), wait + 1100);
    return () => {
      clearTimeout(exit);
      clearTimeout(remove);
    };
  }, []);
  if (gone) return null;
  return (
    <div className="hx-splash" aria-hidden="true">
      <span className="hx-splash-glow" />
      <span className="hx-splash-dust">
        {DUST.map((d, i) => (
          <i
            key={i}
            style={
              {
                "--x": d.x,
                "--s": d.size,
                "--dur": d.dur,
                "--delay": d.delay,
                "--drift": d.drift,
              } as React.CSSProperties
            }
          />
        ))}
      </span>
      <div className="hx-splash-content">
        <svg className="hx-splash-h" viewBox="0 0 120 140" fill="none">
          <defs>
            <linearGradient id="hx-gold" gradientUnits="userSpaceOnUse" x1="20" y1="10" x2="100" y2="130">
              <stop offset="0" stopColor="#f3dca0" />
              <stop offset="0.5" stopColor="#d8b46a" />
              <stop offset="1" stopColor="#a8823a" />
            </linearGradient>
          </defs>
          <path className="hx-s-leg hx-s-leg-a" d="M32 18 V122" pathLength="1" />
          <path className="hx-s-leg hx-s-leg-b" d="M88 122 V18" pathLength="1" />
          <path className="hx-s-bar" d="M32 70 H88" pathLength="1" />
          <circle className="hx-s-spark" cx="32" cy="70" r="3" />
        </svg>
        <span className="hx-splash-word">
          {LETTERS.map((l, i) => (
            <b key={i} style={{ "--i": i } as React.CSSProperties}>
              {l}
            </b>
          ))}
        </span>
        <span className="hx-splash-tag">tu círculo</span>
      </div>
    </div>
  );
}
