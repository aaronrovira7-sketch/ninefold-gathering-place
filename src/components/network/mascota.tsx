import { useEffect, useRef, useState, type FormEvent } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { PawPrint, Crown } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { haptic } from "@/lib/motion";
import {
  MASCOT_CLOSES_AT,
  MAX_PROPOSALS,
  mascotClosed,
  mascotHidden,
  mascotLeft,
} from "@/lib/mascot";
import { Avatar, useNetwork } from "./shell";

type Pending = Record<string, number>;

export function MascotaPage() {
  const n = useNetwork();
  const qc = useQueryClient();
  const [now, setNow] = useState(() => Date.now());
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [float, setFloat] = useState<{ id: number; nameId: string }[]>([]);
  const pending = useRef<Pending>({});
  const flushing = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [mine, setMine] = useState<Pending>({}); // toques aún no reflejados en la base de datos
  const storeKey = `helvetica-mascot-pending:${n.user.id}`;
  const closed = mascotClosed(now);
  const hidden = mascotHidden(now);

  const names = useQuery({
    queryKey: ["mascot-names"],
    refetchInterval: 6000,
    queryFn: async () => {
      const [a, b] = await Promise.all([
        supabase.from("mascot_names").select("*").order("created_at"),
        supabase.from("mascot_taps").select("name_id,user_id,total"),
      ]);
      if (a.error || b.error) return null; // sin migración
      return { names: a.data, taps: b.data };
    },
  });

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  const save = () => {
    try {
      const keep = Object.fromEntries(Object.entries(pending.current).filter(([, v]) => v > 0));
      if (Object.keys(keep).length) localStorage.setItem(storeKey, JSON.stringify(keep));
      else localStorage.removeItem(storeKey);
    } catch {
      /* sin almacenamiento */
    }
  };
  async function flush() {
    timer.current = null;
    if (flushing.current) return;
    flushing.current = true;
    try {
      for (const id of Object.keys(pending.current)) {
        while ((pending.current[id] ?? 0) > 0) {
          const amount = Math.min(50, pending.current[id]!);
          const { error: err } = await supabase.rpc("tap_mascot", { p_name_id: id, n: amount });
          if (err) {
            if (/cerraron|existe|violates/i.test(err.message)) pending.current[id] = 0;
            break;
          }
          pending.current[id]! -= amount;
          save();
          setMine((m) => ({ ...m, [id]: Math.max(0, (m[id] ?? 0) - amount) }));
        }
      }
    } finally {
      flushing.current = false;
    }
    void qc.invalidateQueries({ queryKey: ["mascot-names"] });
  }
  // Recupera toques sin enviar de la última vez y garantiza que nada se pierde al salir
  useEffect(() => {
    try {
      const left = JSON.parse(localStorage.getItem(storeKey) ?? "{}") as Pending;
      if (Object.keys(left).length) {
        pending.current = { ...left };
        setMine({ ...left });
        void flush();
      }
    } catch {
      /* ignorar */
    }
    const out = () => {
      if (Object.values(pending.current).some((v) => v > 0)) void flush();
    };
    const onHide = () => document.visibilityState === "hidden" && out();
    document.addEventListener("visibilitychange", onHide);
    window.addEventListener("pagehide", out);
    return () => {
      document.removeEventListener("visibilitychange", onHide);
      window.removeEventListener("pagehide", out);
      if (timer.current) clearTimeout(timer.current);
      out();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function tap(nameId: string) {
    if (closed) return;
    haptic(8);
    pending.current[nameId] = (pending.current[nameId] ?? 0) + 1;
    setMine((m) => ({ ...m, [nameId]: (m[nameId] ?? 0) + 1 }));
    save();
    if (!timer.current) timer.current = setTimeout(flush, 1000);
    const id = Date.now() + Math.random();
    setFloat((f) => [...f.slice(-20), { id, nameId }]);
    setTimeout(() => setFloat((f) => f.filter((x) => x.id !== id)), 900);
  }

  async function propose(e: FormEvent) {
    e.preventDefault();
    setError("");
    setBusy(true);
    const { error: err } = await supabase.rpc("propose_mascot", { p_name: name });
    setBusy(false);
    if (err) return setError(err.message);
    setName("");
    await qc.invalidateQueries({ queryKey: ["mascot-names"] });
  }

  const data = names.data;
  const rows = (data?.names ?? [])
    .map((r) => {
      const taps = data!.taps.filter((t) => t.name_id === r.id);
      const total = taps.reduce((a, t) => a + t.total, 0) + (mine[r.id] ?? 0);
      const mineTotal = (taps.find((t) => t.user_id === n.user.id)?.total ?? 0) + (mine[r.id] ?? 0);
      return { ...r, total, mineTotal, by: n.profiles.find((p) => p.id === r.proposed_by) };
    })
    .sort((a, b) => b.total - a.total);
  // El día 22 no se ve quién va ganando: orden fijo por antigüedad y sin totales
  if (hidden) rows.sort((a, b) => a.created_at.localeCompare(b.created_at));
  const top = hidden ? 0 : (rows[0]?.total ?? 0);
  const myProposals = rows.filter((r) => r.proposed_by === n.user.id).length;
  const left = mascotLeft(now);

  return (
    <div className="mascota">
      <section className="mascota-head panel">
        <PawPrint size={26} aria-hidden="true" />
        <div>
          <strong>{closed ? "Elecciones cerradas" : "Elecciones: la mascota del círculo"}</strong>
          <small>
            {closed
              ? "El nombre ganador ya está elegido."
              : `Cierran el 22 de diciembre a las 23:59 · ${left.d}d ${String(left.h).padStart(2, "0")}:${String(left.m).padStart(2, "0")}:${String(left.s).padStart(2, "0")}`}
          </small>
        </div>
      </section>
      {names.isSuccess && data === null && (
        <p className="form-error" role="alert">
          Las elecciones aún no están activadas en la base de datos.
        </p>
      )}
      {!closed && data && (
        <form className="mascota-form panel" onSubmit={propose}>
          <label htmlFor="mascot-name">
            PROPÓN UN NOMBRE ({myProposals}/{MAX_PROPOSALS})
          </label>
          <div>
            <input
              id="mascot-name"
              value={name}
              maxLength={24}
              placeholder="Ej. Copo, Hela, Don Helvético…"
              onChange={(e) => setName(e.target.value)}
              disabled={myProposals >= MAX_PROPOSALS}
            />
            <button
              className="primary-button compact"
              disabled={busy || name.trim().length < 2 || myProposals >= MAX_PROPOSALS}
            >
              PROPONER
            </button>
          </div>
          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}
        </form>
      )}
      <p className="mascota-hint">
        {closed
          ? ""
          : hidden
            ? "ÚLTIMO DÍA · el ranking está oculto hasta que cierren las elecciones. Sigue tapeando a ciegas."
            : "Pulsa el nombre las veces que quieras: cada tap suma y nunca se pierde. Gana el que más taps junte."}
      </p>
      <ul className="mascota-list">
        {rows.map((r, i) => (
          <li key={r.id} data-lead={!hidden && i === 0 && top > 0 ? true : undefined}>
            <button
              type="button"
              className="mascota-tap"
              disabled={closed}
              onClick={() => tap(r.id)}
            >
              <span className="mascota-rank">
                {i === 0 && top > 0 ? <Crown size={16} /> : i + 1}
              </span>
              <span className="mascota-name">
                <b>{r.name}</b>
                <small>
                  propuesto por {r.by?.display_name || r.by?.username || "alguien"} · tú:{" "}
                  {r.mineTotal}
                </small>
              </span>
              <span className="mascota-total">{hidden ? "???" : r.total}</span>
              <span
                className="mascota-bar"
                style={{ width: `${top ? (r.total / top) * 100 : 0}%` }}
              />
              {float
                .filter((f) => f.nameId === r.id)
                .map((f) => (
                  <i
                    key={f.id}
                    className="mascota-plus"
                    style={{ left: `${20 + ((f.id * 7919) % 60)}%` }}
                  >
                    +1
                  </i>
                ))}
            </button>
          </li>
        ))}
        {data && rows.length === 0 && (
          <li className="mascota-empty">Aún no hay nombres. Propón el primero.</li>
        )}
      </ul>
      {closed && rows[0] && (
        <section className="mascota-winner panel">
          <Avatar profile={rows[0].by} size="medium" />
          <div>
            <small>LA MASCOTA SE LLAMA</small>
            <strong>{rows[0].name}</strong>
          </div>
        </section>
      )}
      <small className="mascota-foot">
        Cierre: {new Date(MASCOT_CLOSES_AT).toLocaleString("es-ES", { timeZone: "Europe/Madrid" })}
      </small>
    </div>
  );
}
