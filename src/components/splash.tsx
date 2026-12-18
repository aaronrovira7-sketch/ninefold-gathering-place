import { useEffect, useState } from "react";

/**
 * Intro de arranque en móvil (como al abrir Instagram): solo al abrir la app.
 * El script de <head> marca la sesión como ya vista, así que al volver desde segundo plano
 * o cambiar de pantalla no se repite. La animación es CSS pura y empieza antes de que cargue React.
 */
export const SPLASH_SCRIPT = `try{var d=document.documentElement;if(sessionStorage.getItem('hx-splash')){d.dataset.splash='off'}else{sessionStorage.setItem('hx-splash','1');d.dataset.splash='on'}}catch(e){document.documentElement.dataset.splash='on'}`;

export function Splash() {
  const [gone, setGone] = useState(false);
  useEffect(() => {
    if (document.documentElement.dataset["splash"] === "off") {
      setGone(true);
      return;
    }
    const id = setTimeout(() => setGone(true), 3200);
    return () => clearTimeout(id);
  }, []);
  if (gone) return null;
  return (
    <div className="hx-splash" aria-hidden="true">
      <span className="hx-splash-glow" />
      <svg className="hx-splash-h" viewBox="0 0 120 140" fill="none">
        <path className="hx-s-leg hx-s-leg-a" d="M32 18 V122" pathLength="1" />
        <path className="hx-s-leg hx-s-leg-b" d="M88 18 V122" pathLength="1" />
        <path className="hx-s-bar" d="M32 70 H88" pathLength="1" />
      </svg>
      <span className="hx-splash-word">HELVETICA</span>
      <span className="hx-splash-tag">tu círculo</span>
    </div>
  );
}
