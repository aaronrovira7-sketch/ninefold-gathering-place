import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Siren } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { haptic } from "@/lib/motion";
import { showPwaNotification } from "@/lib/pwa-notifications";
import { useNetwork } from "./shell";

const SHOUT = "¡METEROS A HELVETICA YA Y MIRAD ESTO!";

function fire(name: string, note: string | null, id: string) {
  haptic([60, 40, 60, 40, 120]);
  const body = note ? `${SHOUT} · ${note}` : SHOUT;
  window.dispatchEvent(
    new CustomEvent("helvetica-toast", {
      detail: { title: `🚨 ${name.toUpperCase()} LLAMA A TODOS`, body, url: "/home", alarm: true },
    }),
  );
  // Con la app en segundo plano, el aviso va como notificación del sistema
  if (document.visibilityState !== "visible") {
    void showPwaNotification({ title: `🚨 ${name}`, body, url: "/home", tag: `alert-${id}` });
  }
}

/** Escucha las llamadas generales (también las de hace unos minutos si acabas de abrir la app). */
export function AlertListener() {
  const n = useNetwork();
  const nameOf = (id: string) => {
    const p = n.profiles.find((x) => x.id === id);
    return p?.display_name || p?.username || "Alguien";
  };
  useEffect(() => {
    const seenKey = `helvetica-alert-seen:${n.user.id}`;
    const seen = () => {
      try {
        return localStorage.getItem(seenKey) ?? "";
      } catch {
        return "";
      }
    };
    const mark = (at: string) => {
      try {
        localStorage.setItem(seenKey, at);
      } catch {
        /* ignorar */
      }
    };
    // Las de los últimos 15 min que no has visto
    void supabase
      .from("alerts")
      .select("id,user_id,note,created_at")
      .gt("created_at", new Date(Date.now() - 15 * 60_000).toISOString())
      .order("created_at", { ascending: true })
      .then(({ data }) => {
        for (const a of data ?? []) {
          if (a.user_id === n.user.id || a.created_at <= seen()) continue;
          fire(nameOf(a.user_id), a.note, a.id);
          mark(a.created_at);
        }
      });
    const channel = supabase
      .channel(`alerts-${crypto.randomUUID()}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "alerts" }, (payload) => {
        const a = payload.new as {
          id: string;
          user_id: string;
          note: string | null;
          created_at: string;
        };
        mark(a.created_at);
        if (a.user_id !== n.user.id) fire(nameOf(a.user_id), a.note, a.id);
      })
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [n.user.id]);
  return null;
}

/** Botón de INICIO para llamar a todo el círculo. */
export function AlertButton() {
  const n = useNetwork();
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const last = useQuery({
    queryKey: ["my-last-alert"],
    queryFn: async () => {
      const { data } = await supabase
        .from("alerts")
        .select("created_at")
        .eq("user_id", n.user.id)
        .order("created_at", { ascending: false })
        .limit(1);
      return data?.[0]?.created_at ?? null;
    },
    staleTime: 30_000,
  });
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 15_000);
    return () => clearInterval(t);
  }, []);
  const wait = last.data ? Math.max(0, 30 * 60_000 - (now - new Date(last.data).getTime())) : 0;

  async function send() {
    setBusy(true);
    setError("");
    const { error } = await supabase.rpc("send_alert", { p_note: note });
    setBusy(false);
    if (error) return setError(error.message);
    haptic([30, 30, 30]);
    setOpen(false);
    setNote("");
    await qc.invalidateQueries({ queryKey: ["my-last-alert"] });
  }

  return (
    <>
      <button
        type="button"
        className="alert-chip"
        disabled={wait > 0}
        onClick={() => setOpen(true)}
      >
        <Siren size={16} aria-hidden="true" />
        <span>
          {wait > 0 ? `Podrás llamar a todos en ${Math.ceil(wait / 60000)} min` : "LLAMAR A TODOS"}
        </span>
      </button>
      {open && (
        <div className="modal-backdrop" onClick={() => setOpen(false)}>
          <section
            className="welcome-popup"
            role="dialog"
            aria-modal="true"
            onClick={(e) => e.stopPropagation()}
          >
            <h2>🚨 Llamar a todos</h2>
            <p className="update-lead">Les llegará: «{SHOUT}»</p>
            <input
              value={note}
              maxLength={80}
              placeholder="Qué pasa (opcional, 80 máx.)"
              onChange={(e) => setNote(e.target.value)}
            />
            {error && <p role="alert">{error}</p>}
            <button type="button" className="primary-button" disabled={busy} onClick={send}>
              {busy ? "ENVIANDO…" : "AVISAR A TODOS"}
            </button>
            <button type="button" className="secondary-button" onClick={() => setOpen(false)}>
              CANCELAR
            </button>
          </section>
        </div>
      )}
    </>
  );
}
