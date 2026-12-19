import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Ghost, Send, Trophy } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { haptic } from "@/lib/motion";
import { madridDay } from "@/lib/dump";
import { Avatar, useNetwork } from "./shell";

const DAILY = 5;
const MAX_TRIES = 3;
type Tab = "inbox" | "send" | "sent";

/** Susurros recibidos sin resolver: sirve para el aviso del inicio y el dock. */
export function useWhisperInbox() {
  return useQuery({
    queryKey: ["whispers-inbox"],
    refetchInterval: 20_000,
    staleTime: 10_000,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("inbox_whispers");
      return error ? null : data;
    },
  });
}

export function SusurrosPage() {
  const n = useNetwork();
  const qc = useQueryClient();
  const [tab, setTab] = useState<Tab>("inbox");
  const inbox = useWhisperInbox();
  const sent = useQuery({
    queryKey: ["whispers-sent"],
    refetchInterval: 30_000,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("sent_whispers");
      return error ? null : data;
    },
  });
  const scores = useQuery({
    queryKey: ["whispers-scores"],
    refetchInterval: 60_000,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("whisper_scores");
      return error ? [] : data;
    },
  });
  const [to, setTo] = useState("");
  const [body, setBody] = useState("");
  const [msg, setMsg] = useState("");
  const [shake, setShake] = useState("");
  const [note, setNote] = useState<Record<string, string>>({});
  const others = n.profiles.filter((p) => p.id !== n.user.id);
  const name = (id: string | null | undefined) => {
    const p = n.profiles.find((x) => x.id === id);
    return p?.display_name || p?.username || "alguien";
  };

  const send = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.rpc("send_whisper", { p_to: to, p_body: body });
      if (error) throw new Error(error.message);
    },
    onSuccess: async () => {
      haptic([10, 30, 10]);
      setBody("");
      setMsg(`Susurro enviado a ${name(to)}. Nadie sabrá que fuiste tú.`);
      await qc.invalidateQueries({ queryKey: ["whispers-sent"] });
    },
    onError: (e: Error) => setMsg(e.message),
  });
  const guess = useMutation({
    mutationFn: async ({ id, who }: { id: string; who: string }) => {
      const { data, error } = await supabase.rpc("guess_whisper", { p_id: id, p_guess: who });
      if (error) throw new Error(error.message);
      return { id, who, ok: data };
    },
    onSuccess: async ({ id, who, ok }) => {
      if (ok) {
        haptic([20, 40, 20, 40, 60]);
        setNote((m) => ({ ...m, [id]: `¡Era ${name(who)}!` }));
      } else {
        haptic(40);
        setShake(id);
        setTimeout(() => setShake(""), 500);
        setNote((m) => ({ ...m, [id]: `No es ${name(who)}.` }));
      }
      await qc.invalidateQueries({ queryKey: ["whispers-inbox"] });
      await qc.invalidateQueries({ queryKey: ["whispers-scores"] });
    },
    onError: (e: Error, v) => setNote((m) => ({ ...m, [v.id]: e.message })),
  });

  const today = madridDay();
  const sentToday = (sent.data ?? []).filter(
    (w) => madridDay(new Date(w.created_at)) === today,
  ).length;
  const left = Math.max(0, DAILY - sentToday);
  const pending = (inbox.data ?? []).filter((w) => !w.solved && w.tries < MAX_TRIES).length;
  const ranking = [...(scores.data ?? [])]
    .sort((a, b) => Number(b.solved) - Number(a.solved))
    .slice(0, 5);
  const ready = inbox.isSuccess && inbox.data !== null;

  function submit(e: FormEvent) {
    e.preventDefault();
    setMsg("");
    send.mutate();
  }

  return (
    <div className="susurros">
      <section className="susurros-head panel">
        <Ghost size={26} aria-hidden="true" />
        <div>
          <strong>Susurros</strong>
          <small>
            Mensajes anónimos. Tienes {MAX_TRIES} intentos para adivinar quién te susurró.
          </small>
        </div>
      </section>

      {inbox.isSuccess && inbox.data === null && (
        <p className="form-error" role="alert">
          Los susurros aún no están activados en la base de datos.
        </p>
      )}

      <div className="susurros-tabs" role="tablist">
        {(["inbox", "send", "sent"] as Tab[]).map((t) => (
          <button
            key={t}
            type="button"
            role="tab"
            aria-selected={tab === t}
            onClick={() => setTab(t)}
          >
            {t === "inbox"
              ? `RECIBIDOS${pending ? ` · ${pending}` : ""}`
              : t === "send"
                ? "SUSURRAR"
                : "ENVIADOS"}
          </button>
        ))}
      </div>

      {tab === "inbox" && (
        <ul className="susurros-list">
          {ready && (inbox.data ?? []).length === 0 && (
            <li className="susurros-empty">
              Aún no has recibido ninguno. Susurra tú primero y verás cómo se contagia.
            </li>
          )}
          {(inbox.data ?? []).map((w) => {
            const exhausted = !w.solved && w.tries >= MAX_TRIES;
            return (
              <li
                key={w.id}
                className="susurros-card panel"
                data-shake={shake === w.id || undefined}
              >
                <blockquote>{w.body}</blockquote>
                {w.solved ? (
                  <p className="susurros-result">
                    Era <b>{name(w.sender)}</b>
                  </p>
                ) : exhausted ? (
                  <p className="susurros-result muted">
                    Sin intentos. Esta persona se queda en secreto.
                  </p>
                ) : (
                  <>
                    <p className="susurros-ask">
                      ¿Quién fue? · {MAX_TRIES - w.tries}{" "}
                      {MAX_TRIES - w.tries === 1 ? "intento" : "intentos"}
                    </p>
                    <div className="susurros-faces">
                      {others.map((p) => (
                        <button
                          key={p.id}
                          type="button"
                          disabled={guess.isPending}
                          aria-label={p.display_name || p.username}
                          onClick={() => guess.mutate({ id: w.id, who: p.id })}
                        >
                          <Avatar profile={p} size="small" />
                          <small>{p.display_name || p.username}</small>
                        </button>
                      ))}
                    </div>
                    {note[w.id] && <p className="susurros-note">{note[w.id]}</p>}
                  </>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {tab === "send" && (
        <form className="susurros-form panel" onSubmit={submit}>
          <p className="susurros-ask">¿A quién? · te quedan {left} hoy</p>
          <div className="susurros-faces">
            {others.map((p) => (
              <button
                key={p.id}
                type="button"
                data-on={to === p.id || undefined}
                onClick={() => setTo(p.id)}
              >
                <Avatar profile={p} size="small" />
                <small>{p.display_name || p.username}</small>
              </button>
            ))}
          </div>
          <textarea
            value={body}
            maxLength={140}
            rows={3}
            placeholder="Dile algo bonito, un secreto, una pregunta…"
            onChange={(e) => setBody(e.target.value)}
          />
          <div className="susurros-row">
            <small>{body.length}/140</small>
            <button
              className="primary-button compact"
              disabled={!to || !body.trim() || left === 0 || send.isPending}
            >
              <Send size={14} /> {send.isPending ? "ENVIANDO…" : "SUSURRAR"}
            </button>
          </div>
          {msg && <p className="susurros-note">{msg}</p>}
          <small className="susurros-rule">
            Sé buena gente: nada que haga daño. El moderador puede ver quién envía un mensaje si hay
            abuso.
          </small>
        </form>
      )}

      {tab === "sent" && (
        <ul className="susurros-list">
          {(sent.data ?? []).length === 0 && (
            <li className="susurros-empty">No has enviado ninguno todavía.</li>
          )}
          {(sent.data ?? []).map((w) => (
            <li key={w.id} className="susurros-card panel">
              <small>Para {name(w.to_user)}</small>
              <blockquote>{w.body}</blockquote>
              <p className="susurros-result muted">
                {w.solved
                  ? `${name(w.to_user)} ha adivinado que eras tú.`
                  : w.tries >= MAX_TRIES
                    ? "Falló los 3 intentos. Sigues siendo un misterio."
                    : w.tries > 0
                      ? `Lleva ${w.tries} ${w.tries === 1 ? "intento" : "intentos"} fallido${w.tries === 1 ? "" : "s"}.`
                      : "Aún sin abrir o sin adivinar."}
              </p>
            </li>
          ))}
        </ul>
      )}

      {ranking.some((r) => Number(r.solved) > 0) && (
        <section className="susurros-rank panel">
          <h3>
            <Trophy size={14} /> MEJORES DETECTIVES
          </h3>
          <ol>
            {ranking
              .filter((r) => Number(r.solved) > 0)
              .map((r) => (
                <li key={r.user_id}>
                  <span>{name(r.user_id)}</span>
                  <b>
                    {Number(r.solved)}/{Number(r.total)}
                  </b>
                </li>
              ))}
          </ol>
        </section>
      )}
    </div>
  );
}
