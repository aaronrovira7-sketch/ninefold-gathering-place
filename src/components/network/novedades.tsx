import { useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { Bot, CalendarCheck, DoorClosed, Flame, Sparkles } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { haptic } from "@/lib/motion";
import { Avatar, useNetwork } from "./shell";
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
  const n = useNetwork();
  const qc = useQueryClient();
  const door = useRef<HTMLButtonElement>(null);
  const pending = useRef(0);
  const flushTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [mine, setMine] = useState(0); // toques de esta sesión aún no reflejados en la base de datos
  const [combo, setCombo] = useState(0);
  const [bubbles, setBubbles] = useState<{ id: number; x: number; text: string }[]>([]);

  const board = useQuery({
    queryKey: ["knocks"],
    queryFn: async () => {
      const { data, error } = await supabase.from("knocks").select("user_id,total");
      if (error) return null; // sin migración: la puerta funciona igual
      return data;
    },
    refetchInterval: 8000,
  });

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

  async function flush() {
    flushTimer.current = null;
    const amount = pending.current;
    if (!amount) return;
    pending.current = 0;
    const { error } = await supabase.rpc("add_knocks", { n: amount });
    if (error)
      pending.current += amount; // se reintenta con el siguiente toque
    else setMine((m) => Math.max(0, m - amount));
    void qc.invalidateQueries({ queryKey: ["knocks"] });
  }
  useEffect(
    () => () => {
      if (flushTimer.current) clearTimeout(flushTimer.current);
      void flush();
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  const rows = (board.data ?? [])
    .map((r) => ({
      profile: n.profiles.find((p) => p.id === r.user_id),
      total: r.total + (r.user_id === n.user.id ? mine : 0),
      id: r.user_id,
    }))
    .filter((r) => r.profile);
  if (!rows.some((r) => r.id === n.user.id) && mine > 0) {
    rows.push({ profile: n.profiles.find((p) => p.id === n.user.id), total: mine, id: n.user.id });
  }
  rows.sort((a, b) => b.total - a.total);
  const knocks = rows.find((r) => r.id === n.user.id)?.total ?? 0;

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
    setMine((m) => m + 1);
    setCombo((v) => v + 1);
    pending.current += 1;
    if (!flushTimer.current) flushTimer.current = setTimeout(flush, 1200);
    // La puerta tiembla sin volver a montarse (así no se duplica)
    door.current?.animate(
      [
        { transform: "perspective(700px) rotateY(0deg)" },
        { transform: "perspective(700px) rotateY(-5deg) scale(0.99)" },
        { transform: "perspective(700px) rotateY(2deg)" },
        { transform: "perspective(700px) rotateY(0deg)" },
      ],
      { duration: 320, easing: "ease-out" },
    );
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
          ref={door}
          className="tienda-door"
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
      <section className="knock-board panel" aria-label="Toc tocs de cada persona">
        <h2>Quién ha llamado más</h2>
        {rows.length === 0 ? (
          <p className="knock-empty">Nadie ha llamado todavía. Sé el primero.</p>
        ) : (
          <ol>
            {rows.map((r, i) => (
              <li key={r.id} data-me={r.id === n.user.id || undefined}>
                <span className="knock-rank">{i + 1}</span>
                <Avatar profile={r.profile} />
                <span className="knock-name">{r.profile?.display_name || r.profile?.username}</span>
                <b>{r.total}</b>
              </li>
            ))}
          </ol>
        )}
        <small>
          Tú has llamado {knocks} {knocks === 1 ? "vez" : "veces"}
        </small>
      </section>
    </div>
  );
}
