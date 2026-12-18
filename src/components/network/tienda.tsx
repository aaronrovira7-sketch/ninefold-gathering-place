import { useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { haptic } from "@/lib/motion";
import { pad2, storeCountdown, storeIsOpen, STORE_ITEMS } from "@/lib/tienda";
import { Flame, Lock, Check, Hourglass } from "lucide-react";
import { Avatar, useNetwork } from "./shell";
import { useStoreUnlocks } from "@/lib/store-uses";

/** Antes de las 23:00 del viernes: puerta cerrada; después: catálogo. */
export function TiendaPage() {
  const [open, setOpen] = useState(() => storeIsOpen());
  useEffect(() => {
    if (open) return;
    const t = setInterval(() => storeIsOpen() && setOpen(true), 1000);
    return () => clearInterval(t);
  }, [open]);
  return open ? <TiendaCatalogo /> : <TiendaDoor />;
}

function TiendaCatalogo() {
  const n = useNetwork();
  const qc = useQueryClient();
  const unlocks = useStoreUnlocks();
  const [busyId, setBusyId] = useState("");
  const [err, setErr] = useState("");
  async function unlock(id: string) {
    setBusyId(id);
    setErr("");
    const { error } = await supabase.rpc("store_unlock", { p_item: id });
    if (error) setErr(error.message);
    else {
      haptic(20);
      await qc.invalidateQueries({ queryKey: ["store-unlocks"] });
    }
    setBusyId("");
  }
  const streak = n.streaks[n.user.id] ?? 0;
  const next = STORE_ITEMS.find((i) => i.days > streak);
  return (
    <div className="tienda-open">
      <p className="tienda-sign">TIENDA DE RACHAS · ABIERTA</p>
      <section className="tienda-streak panel">
        <Flame size={26} aria-hidden="true" />
        <div>
          <strong>
            {streak} {streak === 1 ? "día" : "días"} de racha
          </strong>
          <small>
            {next
              ? `Te faltan ${next.days - streak} para «${next.name}».`
              : "Lo tienes todo desbloqueado."}
          </small>
        </div>
      </section>
      {err && (
        <p className="form-error" role="alert">
          {err}
        </p>
      )}
      <ul className="store-list">
        {STORE_ITEMS.map((item) => {
          const reached = streak >= item.days;
          const unlocked = unlocks.has(item.id);
          const pct = Math.min(100, Math.round((streak / item.days) * 100));
          return (
            <li key={item.id} className="store-item panel" data-unlocked={unlocked || undefined}>
              <span className="store-badge">{item.days}</span>
              <div className="store-body">
                <h3>{item.name}</h3>
                <p>{item.text}</p>
                {item.limit && <small className="store-limit">Límite: {item.limit}</small>}
                {!reached && !unlocked && (
                  <span className="store-bar" aria-hidden="true">
                    <i style={{ width: `${pct}%` }} />
                  </span>
                )}
              </div>
              <span className="store-state">
                {unlocked ? (
                  item.live ? (
                    <>
                      <Check size={14} /> DESBLOQUEADO
                    </>
                  ) : (
                    <>
                      <Hourglass size={14} /> DESBLOQUEADO · LLEGA PRONTO
                    </>
                  )
                ) : reached ? (
                  <button
                    type="button"
                    className="primary-button compact"
                    disabled={busyId === item.id}
                    onClick={() => unlock(item.id)}
                  >
                    <Lock size={14} /> {busyId === item.id ? "…" : "DESBLOQUEAR"}
                  </button>
                ) : (
                  <>
                    <Lock size={14} /> {item.days - streak} DÍAS
                  </>
                )}
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function TiendaDoor() {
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

  const storeKey = `helvetica-knocks-pending:${n.user.id}`;
  const save = () => {
    try {
      if (pending.current > 0) localStorage.setItem(storeKey, String(pending.current));
      else localStorage.removeItem(storeKey);
    } catch {
      /* sin almacenamiento */
    }
  };
  const flushing = useRef(false);
  async function flush() {
    flushTimer.current = null;
    if (flushing.current) return;
    flushing.current = true;
    try {
      // La base de datos admite hasta 50 por llamada: se envía en tandas.
      while (pending.current > 0) {
        const amount = Math.min(50, pending.current);
        const { error } = await supabase.rpc("add_knocks", { n: amount });
        if (error) break; // se queda guardado y se reintenta
        pending.current -= amount;
        save();
        setMine((m) => Math.max(0, m - amount));
      }
    } finally {
      flushing.current = false;
    }
    void qc.invalidateQueries({ queryKey: ["knocks"] });
  }
  // Recupera toques que no llegaron a enviarse la última vez (cerraste la app de golpe)
  useEffect(() => {
    try {
      const left = Number(localStorage.getItem(storeKey) ?? 0);
      if (left > 0 && pending.current === 0) {
        pending.current = left;
        setMine((m) => m + left);
        void flush();
      }
    } catch {
      /* ignorar */
    }
    const out = () => {
      if (pending.current > 0) void flush();
    };
    const onHide = () => document.visibilityState === "hidden" && out();
    document.addEventListener("visibilitychange", onHide);
    window.addEventListener("pagehide", out);
    return () => {
      document.removeEventListener("visibilitychange", onHide);
      window.removeEventListener("pagehide", out);
      if (flushTimer.current) clearTimeout(flushTimer.current);
      out();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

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
    save();
    if (!flushTimer.current) flushTimer.current = setTimeout(flush, 1200);
    // La puerta tiembla sin volver a montarse (así no se duplica)
    door.current?.animate(
      [
        { transform: "translateX(0) rotate(0deg)" },
        { transform: "translateX(-5px) rotate(-1.2deg)" },
        { transform: "translateX(4px) rotate(0.8deg)" },
        { transform: "translateX(0) rotate(0deg)" },
      ],
      { duration: 280, easing: "ease-out" },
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
