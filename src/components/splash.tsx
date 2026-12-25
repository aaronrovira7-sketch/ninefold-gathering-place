import { useEffect, useState } from "react";

/**
 * Intro de arranque en móvil (como al abrir Instagram): solo al abrir la app.
 * El script de <head> marca la sesión como ya vista, así que al volver desde segundo plano
 * o cambiar de pantalla no se repite. La animación es CSS pura (solo transform/opacidad, va por GPU)
 * y empieza antes de que cargue React. La salida espera a que la app esté lista.
 */
export const SPLASH_SCRIPT = `try{var d=document.documentElement;if(sessionStorage.getItem('hx-splash')){d.dataset.splash='off'}else{sessionStorage.setItem('hx-splash','1');d.dataset.splash='on';setTimeout(function(){if(d.dataset.splash==='on')d.dataset.splashExit=''},3200)}}catch(e){var d=document.documentElement;d.dataset.splash='on';setTimeout(function(){d.dataset.splashExit=''},3200)}`;

/** Tiempo mínimo que se ve la intro, contado desde que se empezó a cargar la página. */
const MIN_MS = 2700;
const LETTERS = "Helvetica".split("");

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
    const remove = setTimeout(() => setGone(true), wait + 900);
    return () => {
      clearTimeout(exit);
      clearTimeout(remove);
    };
  }, []);
  if (gone) return null;
  return (
    <div className="hx-splash" aria-hidden="true">
      <i className="hx-sp-line" />
      <div className="hx-sp-word">
        {LETTERS.map((l, i) => (
          <b key={i} style={{ "--i": i } as React.CSSProperties}>
            {l}
          </b>
        ))}
        <sup>®</sup>
      </div>
      <div className="hx-sp-meta">
        <span className="hx-sp-count" />
        <span>tu círculo</span>
        <span>2026</span>
      </div>
    </div>
  );
}
