import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { BookOpen, Gift, Sparkles, X, Camera } from "lucide-react";
import { Link } from "@tanstack/react-router";
import "./gift-reveal.css";

const PRIZES = ["📚", "🎧", "✨", "🎁", "💌", "🌟", "📖", "🎄"];

export function GiftReveal({ userId, name }: { userId: string; name: string }) {
  const [phase, setPhase] = useState<"spin" | "reveal" | "closed">("closed");
  const [tick, setTick] = useState(0);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const key = `ninefold-christmas-gift-v1-${userId}`;
    if (!window.localStorage.getItem(key)) setReady(true);
  }, [userId]);

  useEffect(() => {
    if (phase !== "spin") return;
    const timer = window.setInterval(() => setTick((v) => v + 1), 75);
    return () => window.clearInterval(timer);
  }, [phase]);

  useEffect(() => {
    if (ready) {
      const timer = window.setTimeout(() => setPhase("spin"), 700);
      return () => window.clearTimeout(timer);
    }
  }, [ready]);

  function close() {
    window.localStorage.setItem(`ninefold-christmas-gift-v1-${userId}`, "seen");
    setPhase("closed");
  }

  if (!ready || phase === "closed") return null;
  const prize = PRIZES[tick % PRIZES.length];

  return createPortal(
    <div className="gift-reveal" role="dialog" aria-modal="true" aria-label="Tu regalo de Navidad">
      <div className="gift-confetti" aria-hidden="true">{Array.from({ length: 34 }, (_, i) => <i key={i} style={{ left: `${(i * 37) % 100}%`, animationDelay: `-${i * 0.23}s`, animationDuration: `${3 + (i % 7) * 0.4}s` }} />)}</div>
      <button className="gift-close" onClick={close} aria-label="Cerrar"><X size={20} /></button>
      <div className="gift-card">
        <span className="gift-eyebrow"><Sparkles size={14} /> UNA SORPRESA PARA TI</span>
        <h1>HOLA <em>{name || "TÚ"}</em></h1>
        <p className="gift-intro">TU REGALO DE NAVIDAD ES...</p>
        <div className={phase === "spin" ? "gift-wheel is-spinning" : "gift-wheel is-stopped"} aria-live="polite">
          <div className="gift-wheel-glow" />
          <span>{phase === "spin" ? prize : "🎁"}</span>
          <small>{phase === "spin" ? "EL DESTINO ESTÁ DECIDIENDO" : "TU REGALO"}</small>
        </div>
        {phase === "spin" ? (
          <button className="gift-open-button" onClick={() => setPhase("reveal")}>ABRIR MI REGALO <Gift size={18} /></button>
        ) : (
          <div className="gift-unlocked">
            <div className="gift-burst">🎉</div>
            <h2>¡SE ABRE!</h2>
            <p className="gift-reveal-copy">Este año no te ha tocado una cosa. Te han tocado <b>dos espacios nuevos</b> dentro de Ninefold.</p>
            <section className="gift-unlock-row">
              <BookOpen size={22} />
              <div><b>FANFICS</b><span>Acceso anticipado para Ricely, Samanta y Ángeles. Sin requisito de racha.</span></div>
              <Link to="/fanfics" onClick={close}>ABRIR</Link>
            </section>
            <section className="gift-unlock-row">
              <Camera size={22} />
              <div><b>MODO HISTORIAS</b><span>Acceso anticipado para Aarón, Isa, Sara, Andrea, Nirvana y Angie. Sin requisito de racha.</span></div>
              <Link to="/historias" onClick={close}>ABRIR</Link>
            </section>
            <button className="gift-done" onClick={close}>GUARDAR MI REGALO</button>
          </div>
        )}
        <span className="gift-footer">NINEFOLD · NAVIDAD 2026</span>
      </div>
    </div>,
    document.body,
  );
}
