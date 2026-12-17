import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { Bot, CalendarCheck, DoorClosed, Flame, Sparkles } from "lucide-react";
import { haptic } from "@/lib/motion";
import { pad2, storeCountdown } from "@/lib/tienda";

const KEY = "helvetica-actualizacion-loca-v1";

const ITEMS = [
  {
    icon: Flame,
    title: "Tienda de rachas",
    text: "Se abrirá pronto. Al desbloquear rachas de más de 10 días se podrán obtener beneficios exclusivos de Helvetica.",
    full: "La tienda de rachas se abrirá pronto, al desbloquear rachas de más de 10 días se podrá obtener de beneficios exclusivos de Helvetica.",
  },
  {
    icon: Bot,
    title: "Hat, el chat de IA de Helvetica",
    text: "Trabajará todos tus módulos y dudas a partir de 2027.",
    full: "Hat, el chat de IA de Helvetica, trabajará todos tus módulos y dudas a partir de 2027.",
  },
  {
    icon: CalendarCheck,
    title: "Summary de diciembre",
    text: "Se adelanta al 22 de diciembre, pudiendo publicar tus estadísticas de racha y dumps del mes.",
    full: "El Summary de Diciembre se adelanta al 22 de diciembre, pudiendo publicar tus estadísticas de racha y dumps del mes.",
  },
];

/** Pop-up de la actualización: sale una vez por persona y dispositivo, después del aviso de bienvenida. */
export function UpdatePopup({ userId, name }: { userId: string; name: string }) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    try {
      if (!localStorage.getItem(`${KEY}:${userId}`)) setOpen(true);
    } catch {
      setOpen(true);
    }
  }, [userId]);

  function close() {
    try {
      localStorage.setItem(`${KEY}:${userId}`, "1");
    } catch {
      /* volverá a salir */
    }
    setOpen(false);
  }

  if (!open) return null;
  return (
    <div className="modal-backdrop welcome-backdrop update-backdrop" onClick={close}>
      <section
        className="welcome-popup update-popup"
        role="dialog"
        aria-modal="true"
        aria-labelledby="update-title"
        onClick={(event) => event.stopPropagation()}
      >
        <span className="welcome-badge static" aria-hidden="true">
          <Sparkles size={26} />
        </span>
        <h2 id="update-title">Actualización loca</h2>
        <p className="update-lead">
          <strong>{name}</strong>, ¡prepárate para acabar 2026 por todo lo alto!
        </p>
        <ul className="update-list">
          {ITEMS.map((item) => (
            <li key={item.title}>
              <item.icon size={18} aria-hidden="true" />
              <span>{item.full}</span>
            </li>
          ))}
        </ul>
        <Link to="/tienda" className="primary-button update-store" onClick={close}>
          <DoorClosed size={16} /> IR A LA TIENDA
        </Link>
        <button type="button" className="secondary-button" onClick={close}>
          CERRAR
        </button>
      </section>
    </div>
  );
}

export function NovedadesPage() {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  const c = storeCountdown(now);
  return (
    <div className="novedades">
      <header className="novedades-head">
        <span className="welcome-badge static" aria-hidden="true">
          <Sparkles size={26} />
        </span>
        <h1>Actualización loca</h1>
        <p>Así acabamos 2026 por todo lo alto.</p>
      </header>
      <ul className="novedades-grid">
        {ITEMS.map((item, i) => (
          <li key={item.title} className="panel novedad" style={{ animationDelay: `${i * 70}ms` }}>
            <item.icon size={22} aria-hidden="true" />
            <div>
              <h2>{item.title}</h2>
              <p>{item.text}</p>
            </div>
          </li>
        ))}
      </ul>
      <Link to="/tienda" className="panel novedad-store">
        <DoorClosed size={22} aria-hidden="true" />
        <span>
          <strong>IR A LA TIENDA</strong>
          <small>
            {c.finished
              ? "Ya es la hora…"
              : `Abre en ${pad2(c.hours)}:${pad2(c.minutes)}:${pad2(c.seconds)}`}
          </small>
        </span>
      </Link>
    </div>
  );
}

/** Tienda de rachas: de momento solo una puerta cerrada a la que se puede llamar. */
export function TiendaPage() {
  const [now, setNow] = useState(() => Date.now());
  const [knocks, setKnocks] = useState(() => {
    try {
      return Number(localStorage.getItem("helvetica-toctoc") ?? 0) || 0;
    } catch {
      return 0;
    }
  });
  const [combo, setCombo] = useState(0);
  const [bubbles, setBubbles] = useState<{ id: number; x: number; text: string }[]>([]);
  const [shake, setShake] = useState(0);

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  // El combo se apaga si dejas de llamar un par de segundos (como los regalos de TikTok Live)
  useEffect(() => {
    if (!combo) return;
    const id = setTimeout(() => setCombo(0), 2200);
    return () => clearTimeout(id);
  }, [combo]);

  const c = storeCountdown(now);
  const lines =
    knocks < 4
      ? "Nadie abre…"
      : knocks < 12
        ? "Se oyen pasos al otro lado…"
        : knocks < 30
          ? "Shhh. Vuelve cuando abra."
          : "Sigue llamando y no abren más rápido 😌";

  function knock() {
    haptic([14, 40, 14]);
    const next = knocks + 1;
    setKnocks(next);
    setCombo((v) => v + 1);
    setShake((v) => v + 1);
    try {
      localStorage.setItem("helvetica-toctoc", String(next));
    } catch {
      /* sin almacenamiento */
    }
    const id = Date.now() + Math.random();
    const texts = ["toc", "toc toc", "🔥", "H", "✨", "toc!"];
    setBubbles((b) => [
      ...b.slice(-14),
      { id, x: 8 + Math.random() * 78, text: texts[Math.floor(Math.random() * texts.length)]! },
    ]);
    setTimeout(() => setBubbles((b) => b.filter((x) => x.id !== id)), 1800);
  }

  return (
    <div className="tienda">
      <p className="tienda-sign">TIENDA DE RACHAS</p>
      <div className="tienda-stage">
        <button
          type="button"
          key={shake}
          className="tienda-door"
          data-knock={shake > 0 || undefined}
          aria-label="Dar toc toc a la puerta"
          onClick={knock}
        >
          <span className="door-panel door-panel-a" />
          <span className="door-panel door-panel-b" />
          <span className="door-knob" />
          <span className="door-plate">CERRADO</span>
          <span className="door-light" />
        </button>
        <div className="knock-bubbles" aria-hidden="true">
          {bubbles.map((b) => (
            <span key={b.id} style={{ left: `${b.x}%` }}>
              {b.text}
            </span>
          ))}
        </div>
        {combo > 0 && (
          <div className="knock-combo" key={combo} aria-live="polite">
            TOC TOC <b>x{combo}</b>
          </div>
        )}
      </div>
      <p className="tienda-hint">Toca la puerta · {lines}</p>
      <div className="tienda-count" role="timer" aria-label="Tiempo para que abra la tienda">
        <small>{c.finished ? "ES LA HORA" : "ABRE EL VIERNES A LAS 23:00"}</small>
        <strong>
          {pad2(c.hours)}:{pad2(c.minutes)}:{pad2(c.seconds)}
        </strong>
      </div>
      <p className="tienda-knocks">
        Has llamado <b>{knocks}</b> {knocks === 1 ? "vez" : "veces"}
      </p>
    </div>
  );
}
