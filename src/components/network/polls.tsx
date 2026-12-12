import { useState } from "react";
import { Plus, ArrowUpRight, X, ChartNoAxesColumn } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useQueryClient } from "@tanstack/react-query";
import { useNetwork, SectionTitle, Empty, Avatar } from "./shell";
import { useAction } from "./wall";
export function PollsPage() {
  const n = useNetwork();
  const qc = useQueryClient();
  const [create, setCreate] = useState(false);
  const [question, setQuestion] = useState("");
  const [options, setOptions] = useState(["", ""]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const action = useAction();
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const { error } = await supabase.rpc("create_poll", {
        question_text: question.trim(),
        labels: options.map((o) => o.trim()),
      });
      if (error) throw error;
      await qc.invalidateQueries({ queryKey: ["network"] });
      setCreate(false);
      setQuestion("");
      setOptions(["", ""]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo crear la encuesta.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <SectionTitle title="EL CÍRCULO DECIDE." description="Una pregunta. Una decisión en común.">
        <button className="primary-button compact" onClick={() => setCreate(true)}>
          <Plus size={15} /> NUEVA ENCUESTA
        </button>
      </SectionTitle>
      <div className="poll-grid">
        {n.polls.map((p) => {
          const votes = n.votes.filter((v) => v.poll_id === p.id);
          const mine = votes.find((v) => v.user_id === n.user.id);
          return (
            <article className="panel poll-card" key={p.id}>
              <header>
                <Avatar profile={n.profiles.find((x) => x.id === p.user_id)} size="small" />
                <span>@{n.profiles.find((x) => x.id === p.user_id)?.username}</span>
                <span className="category-badge">{p.closed ? "CERRADA" : "ABIERTA"}</span>
              </header>
              <h2>{p.question}</h2>
              <div className="poll-options">
                {n.options
                  .filter((o) => o.poll_id === p.id)
                  .map((o) => {
                    const count = votes.filter((v) => v.option_id === o.id).length;
                    const percent = votes.length ? Math.round((count / votes.length) * 100) : 0;
                    return (
                      <button
                        className={mine?.option_id === o.id ? "selected" : ""}
                        key={o.id}
                        disabled={!!mine || p.closed || action.isPending}
                        onClick={() =>
                          action.mutate(() =>
                            supabase
                              .from("poll_votes")
                              .insert({ poll_id: p.id, option_id: o.id, user_id: n.user.id }),
                          )
                        }
                      >
                        <i style={{ width: `${percent}%` }} />
                        <span>{o.label}</span>
                        <b>{percent}%</b>
                      </button>
                    );
                  })}
              </div>
              <footer>
                <span>
                  {votes.length} / 9 VOTOS {mine ? "· YA HAS VOTADO" : ""}
                </span>
                {p.user_id === n.user.id && !p.closed && (
                  <button
                    onClick={() =>
                      action.mutate(() =>
                        supabase.from("polls").update({ closed: true }).eq("id", p.id),
                      )
                    }
                  >
                    CERRAR ENCUESTA
                  </button>
                )}
              </footer>
            </article>
          );
        })}
      </div>
      {!n.polls.length && (
        <Empty
          icon={ChartNoAxesColumn}
          title="¿QUÉ PIENSA EL CÍRCULO?"
          detail="Crea la primera encuesta. Cada miembro tiene un voto."
        />
      )}
      {action.error && (
        <p className="form-error" role="alert">
          {action.error.message}
        </p>
      )}
      {create && (
        <div className="modal-backdrop">
          <form
            className="search-modal"
            role="dialog"
            aria-label="Crear encuesta"
            onSubmit={submit}
          >
            <div className="modal-heading">
              <h2>PREGUNTA AL CÍRCULO.</h2>
              <button
                type="button"
                aria-label="Cerrar encuesta"
                className="icon-button"
                onClick={() => setCreate(false)}
              >
                <X size={18} />
              </button>
            </div>
            <label className="field-label">TU PREGUNTA</label>
            <input
              aria-label="Pregunta de la encuesta"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              maxLength={250}
              placeholder="La pregunta que todos se hacen…"
              required
            />
            <div className="poll-create-options">
              {options.map((o, i) => (
                <input
                  key={i}
                  aria-label={`Opción ${i + 1}`}
                  value={o}
                  onChange={(e) =>
                    setOptions(options.map((x, j) => (j === i ? e.target.value : x)))
                  }
                  placeholder={`Opción ${i + 1}`}
                  maxLength={150}
                  required
                />
              ))}
            </div>
            <button
              type="button"
              className="text-button"
              disabled={options.length >= 8}
              onClick={() => setOptions([...options, ""])}
            >
              <Plus size={14} /> AÑADIR OPCIÓN
            </button>
            {error && (
              <p className="form-error" role="alert">
                {error}
              </p>
            )}
            <button
              className="primary-button"
              disabled={busy || !question.trim() || options.some((o) => !o.trim())}
            >
              {busy ? "CREANDO…" : "QUE DECIDA EL CÍRCULO"}
              <ArrowUpRight size={16} />
            </button>
          </form>
        </div>
      )}
    </>
  );
}
