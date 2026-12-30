import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { ArrowRight, Sparkles } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useNetwork } from "./shell";

/** Fecha límite: 31 de diciembre de 2026 a las 23:00 en Madrid (CET = UTC+1). */
const CUTOFF_MS = Date.UTC(2026, 11, 31, 22, 0, 0);
const isBeforeCutoff = () => Date.now() < CUTOFF_MS;

export function Resolution2027Intro() {
  const n = useNetwork();
  const qc = useQueryClient();
  const me = n.profiles.find((p) => p.id === n.user.id);
  const displayName = me?.display_name || me?.username || "Un miembro";

  const [visible, setVisible] = useState(false);
  const [text, setText] = useState("");
  const [stage, setStage] = useState<"write" | "casting" | "done">("write");
  const [error, setError] = useState("");

  // Bloquea la app hasta que escribas tu propósito (se comprueba en la base de datos, no en el navegador)
  useEffect(() => {
    if (!isBeforeCutoff()) return;
    let cancelled = false;
    (async () => {
      const { data, error: qErr } = await supabase
        .from("posts")
        .select("id")
        .eq("author_id", n.user.id)
        .like("body", "% tiene su propósito de 2027, y es: %")
        .limit(1);
      if (cancelled || qErr) return;
      if (!data || data.length === 0) setVisible(true);
    })();
    return () => {
      cancelled = true;
    };
  }, [n.user.id]);

  if (!visible) return null;

  async function castWish(e: React.FormEvent) {
    e.preventDefault();
    const purpose = text.trim();
    if (!purpose) return;
    setError("");
    setStage("casting");

    try {
      const postBody = `${displayName} tiene su propósito de 2027, y es: ${purpose}`;
      const base = { body: postBody, category: "GENERAL", anonymous: false, image_path: null };
      let { error: insertErr } = await supabase
        .from("posts")
        .insert({ ...base, special: "resolution_2027" });
      // Si la migración 0029 aún no está aplicada, publica igualmente (se reconoce por el texto)
      if (insertErr && /special/i.test(insertErr.message))
        ({ error: insertErr } = await supabase.from("posts").insert(base));
      if (insertErr) throw insertErr;
      await qc.invalidateQueries({ queryKey: ["network"] });
      window.setTimeout(() => {
        setStage("done");
        window.setTimeout(() => setVisible(false), 1800);
      }, 2400);
    } catch (err) {
      setStage("write");
      setError(err instanceof Error ? err.message : "No se pudo lanzar tu deseo.");
    }
  }

  return (
    <div
      className={`wish-overlay stage-${stage}`}
      role="dialog"
      aria-modal="true"
      aria-label="Propósito de 2027"
    >
      <div className="wish-cosmos" aria-hidden="true">
        <i className="wish-orbit o1" />
        <i className="wish-orbit o2" />
        <i className="wish-orbit o3" />
      </div>

      <div className="wish-stage">
        <div className="wish-well-scene" aria-hidden="true">
          <div className="wish-coin">
            <span />
          </div>
          <div className="wish-ripples">
            <i />
            <i />
            <i />
          </div>
          <div className="wish-well-rim" />
          <div className="wish-well-water" />
        </div>

        <span className="wish-kicker">
          <Sparkles size={13} aria-hidden="true" /> FUENTE DE DESEOS · HASTA EL 31 A LAS 23:00
        </span>
        <h1 className="wish-title">
          {stage === "write" && "TU PROPÓSITO DE 2027"}
          {stage === "casting" && "EL UNIVERSO ESCUCHA"}
          {stage === "done" && "DESEO MANIFESTADO"}
        </h1>

        {stage === "write" && (
          <form className="wish-form" onSubmit={castWish}>
            <p className="wish-subtitle">
              Sin límite de caracteres. Se publicará en el muro como un mensaje especial de{" "}
              <b>{displayName}</b>.
            </p>
            <textarea
              aria-label="Tu propósito de 2027"
              placeholder="Escribe todo lo que quieres manifestar para 2027…"
              value={text}
              onChange={(e) => setText(e.target.value)}
              rows={5}
              required
              autoFocus
            />
            {error && (
              <p className="form-error" role="alert">
                {error}
              </p>
            )}
            <button type="submit" className="wish-submit" disabled={!text.trim()}>
              <span>LANZAR LA MONEDA</span>
              <ArrowRight size={18} aria-hidden="true" />
            </button>
          </form>
        )}

        {stage === "casting" && (
          <p className="wish-status">Tu moneda cae al fondo. Publicando en el muro…</p>
        )}
        {stage === "done" && (
          <p className="wish-status">Ya forma parte de la historia de 2027 en Helvetica.</p>
        )}
      </div>
    </div>
  );
}
