import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Sparkles, X, Eye, EyeOff } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import {
  dropPhase,
  dropPost,
  dropSeen,
  dropStreak,
  hhmm,
  markDrop,
  type DropPhase,
} from "@/lib/drop";
import { Avatar, useNetwork } from "./shell";
import { PostCard } from "./wall";

export function useDropPhase() {
  const [p, setP] = useState<DropPhase>(() => dropPhase());
  useEffect(() => {
    const t = setInterval(() => setP(dropPhase()), 1000);
    return () => clearInterval(t);
  }, []);
  return p;
}

/** Quién la ha visto en directo hoy (si falta la migración, vacío). */
function useDropViews(day: string, enabled: boolean) {
  return useQuery({
    queryKey: ["drop-views", day],
    enabled,
    refetchInterval: 10_000,
    queryFn: async () => {
      const { data, error } = await supabase.from("drop_views").select("user_id").eq("day", day);
      return error ? [] : data.map((r) => r.user_id);
    },
  });
}

const mmss = (s: number) =>
  `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;

/** Franja del inicio: un secreto diario que solo existe unos minutos. */
export function DropChip() {
  const n = useNetwork();
  const p = useDropPhase();
  const seen = dropSeen(n.user.id, p.day);
  const views = useDropViews(p.day, p.phase !== "before").data ?? [];
  const total = n.profiles.length;
  const streak = dropStreak(n.user.id, p.day);
  const open = () => window.dispatchEvent(new Event("helvetica-open-drop"));
  if (p.phase === "live")
    return (
      <button type="button" className="drop-chip live" onClick={open}>
        <Sparkles size={16} aria-hidden="true" />
        <span>
          <b>¡CAÍDA EN DIRECTO!</b>{" "}
          <small>
            quedan {mmss(p.secondsLeft)} · la han visto {views.length} de {total}
            {streak > 0 ? ` · racha de ${streak}` : ""}
          </small>
        </span>
      </button>
    );
  if (p.phase === "after")
    return (
      <button type="button" className="drop-chip over" onClick={open}>
        {seen === "live" ? (
          <Eye size={16} aria-hidden="true" />
        ) : (
          <EyeOff size={16} aria-hidden="true" />
        )}
        <span>
          <b>{seen === "live" ? "Caída de hoy vista" : "Te la perdiste"}</b>{" "}
          <small>
            salió a las {hhmm(p.at)} · la vieron {views.length} de {total} en directo
            {streak > 0 ? ` · racha de ${streak}` : ""}
          </small>
        </span>
      </button>
    );
  return (
    <div className="drop-chip wait">
      <Sparkles size={16} aria-hidden="true" />
      <span>
        <b>CAÍDA DE HOY</b>{" "}
        <small>sale en un momento secreto entre las 13:00 y las 23:00 · dura 15 min</small>
      </span>
    </div>
  );
}

/** Pantalla completa cuando cae la sorpresa: el recuerdo solo se ve en directo. */
export function DropLayer() {
  const n = useNetwork();
  const p = useDropPhase();
  const [open, setOpen] = useState(false);
  const [announced, setAnnounced] = useState("");

  useEffect(() => {
    const on = () => setOpen(true);
    window.addEventListener("helvetica-open-drop", on);
    return () => window.removeEventListener("helvetica-open-drop", on);
  }, []);
  // Al caer, si estás dentro, te salta sola
  useEffect(() => {
    if (p.phase === "live" && announced !== p.day) {
      setAnnounced(p.day);
      markDrop(n.user.id, p.day, "live");
      void supabase
        .from("drop_views")
        .upsert({ day: p.day, user_id: n.user.id }, { ignoreDuplicates: true });
      setOpen(true);
    }
  }, [p, announced, n.user.id]);
  // Si abres la app con la caída en directo, también cuenta
  useEffect(() => {
    if (open && p.phase === "live") {
      markDrop(n.user.id, p.day, "live");
      void supabase
        .from("drop_views")
        .upsert({ day: p.day, user_id: n.user.id }, { ignoreDuplicates: true });
    }
    if (open && p.phase === "after") markDrop(n.user.id, p.day, "late");
  }, [open, p.phase, p.day, n.user.id]);

  const online = useQuery({
    queryKey: ["drop-online"],
    enabled: open && p.phase === "live",
    refetchInterval: 15_000,
    queryFn: async () => {
      const { data } = await supabase.from("profiles").select("id,last_seen");
      return (data ?? [])
        .filter((r) => r.last_seen && Date.now() - new Date(r.last_seen).getTime() < 130_000)
        .map((r) => r.id);
    },
  });

  if (!open || p.phase === "before") return null;
  const post = dropPost(n.posts, p.day);
  const live = p.phase === "live";
  const was = dropSeen(n.user.id, p.day) === "live";
  const viewers = useDropViews(p.day, true).data ?? [];
  const sawProfiles = viewers.map((id) => n.profiles.find((x) => x.id === id)).filter(Boolean);
  const missed = n.profiles.filter((x) => !viewers.includes(x.id));
  const here = (online.data ?? []).map((id) => n.profiles.find((x) => x.id === id)).filter(Boolean);

  return (
    <div className="drop-layer" role="dialog" aria-modal="true" aria-label="Caída del día">
      <button
        type="button"
        className="drop-close"
        aria-label="Cerrar"
        onClick={() => setOpen(false)}
      >
        <X size={20} />
      </button>
      <div className="drop-card" data-live={live || undefined}>
        <p className="drop-kicker">
          <Sparkles size={14} aria-hidden="true" />{" "}
          {live ? "CAÍDA EN DIRECTO" : "CAÍDA DE LAS " + hhmm(p.at)}
        </p>
        {live && <p className="drop-timer">{mmss(p.secondsLeft)}</p>}
        <h2>{live ? "Esto solo se ve ahora" : was ? "La viste en directo" : "Te la perdiste"}</h2>
        {live && (
          <div className="drop-here">
            <div className="drop-here-faces">
              {here.slice(0, 9).map((x) => (
                <Avatar key={x!.id} profile={x} size="small" />
              ))}
            </div>
            <small>
              {here.length > 1
                ? `${here.length} dentro ahora mismo`
                : "Eres el primero en verla. Que se enteren."}
            </small>
          </div>
        )}
        {!live && (
          <div className="drop-who">
            <small>
              {sawProfiles.length > 0
                ? `La vieron en directo: ${sawProfiles.map((x) => x!.display_name || x!.username).join(", ")}`
                : "Nadie la vio en directo."}
            </small>
            {missed.length > 0 && (
              <small>
                Se la perdieron: {missed.map((x) => x.display_name || x.username).join(", ")}
              </small>
            )}
          </div>
        )}
        <div className="drop-memory" data-locked={!live && !was ? true : undefined}>
          {post ? (
            <PostCard post={post} />
          ) : (
            <p className="drop-empty">
              Hoy no hay recuerdo: sube algo al muro y mañana puede salir.
            </p>
          )}
          {!live && !was && (
            <div className="drop-veil">
              <EyeOff size={26} aria-hidden="true" />
              <b>Solo se veía en directo</b>
              <small>Mañana habrá otra, a otra hora.</small>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/** Versión pastilla para la fila de accesos del inicio. */
export function DropPill() {
  const n = useNetwork();
  const p = useDropPhase();
  const seen = dropSeen(n.user.id, p.day);
  const open = () => window.dispatchEvent(new Event("helvetica-open-drop"));
  if (p.phase === "live")
    return (
      <button type="button" className="home-pill live" onClick={open}>
        <Sparkles size={15} aria-hidden="true" />
        <span>
          <b>¡CAÍDA!</b>
          <small>quedan {mmss(p.secondsLeft)}</small>
        </span>
      </button>
    );
  if (p.phase === "after")
    return (
      <button type="button" className="home-pill" onClick={open}>
        {seen === "live" ? (
          <Eye size={15} aria-hidden="true" />
        ) : (
          <EyeOff size={15} aria-hidden="true" />
        )}
        <span>
          <b>{seen === "live" ? "Caída vista" : "Te la perdiste"}</b>
          <small>salió a las {hhmm(p.at)}</small>
        </span>
      </button>
    );
  return (
    <div className="home-pill wait">
      <Sparkles size={15} aria-hidden="true" />
      <span>
        <b>Caída de hoy</b>
        <small>hora secreta · 15 min</small>
      </span>
    </div>
  );
}
