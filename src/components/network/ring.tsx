import { useEffect, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Megaphone } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { haptic } from "@/lib/motion";
import { useNetwork } from "./shell";

/** Pantalla de alarma que sale a todos cuando alguien llama al círculo. */
export function RingOverlay() {
  const [from, setFrom] = useState<string | null>(null);
  const navigate = useNavigate();
  useEffect(() => {
    const on = (e: Event) => {
      setFrom((e as CustomEvent<{ from: string }>).detail.from || "Alguien");
      haptic([200, 80, 200, 80, 400]);
    };
    window.addEventListener("helvetica-ring", on);
    return () => window.removeEventListener("helvetica-ring", on);
  }, []);
  useEffect(() => {
    if (!from) return;
    const t = setTimeout(() => setFrom(null), 12_000);
    return () => clearTimeout(t);
  }, [from]);
  if (!from) return null;
  return (
    <div className="ring-overlay" role="alertdialog" aria-label="Llamada al círculo">
      <Megaphone size={54} aria-hidden="true" />
      <p>{from} llama a todos</p>
      <h2>¡METEROS A HELVETICA YA!</h2>
      <button
        type="button"
        className="primary-button"
        onClick={() => {
          setFrom(null);
          void navigate({ to: "/dump" });
        }}
      >
        VOY
      </button>
      <button type="button" className="text-button" onClick={() => setFrom(null)}>
        Cerrar
      </button>
    </div>
  );
}

function ago(ms: number) {
  const m = Math.floor(ms / 60000);
  if (m < 1) return "hace un momento";
  if (m < 60) return `hace ${m} min`;
  return `hace ${Math.floor(m / 60)} h`;
}

/** Botón de INICIO para llamar a todo el círculo. */
export function RingButton() {
  const n = useNetwork();
  const qc = useQueryClient();
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 15_000);
    return () => clearInterval(t);
  }, []);
  const last = useQuery({
    queryKey: ["rings"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("rings")
        .select("user_id,created_at")
        .order("created_at", { ascending: false })
        .limit(1);
      if (error) return null;
      return data[0] ?? null;
    },
    refetchInterval: 20_000,
  });
  const call = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.rpc("ring_circle");
      if (error) throw new Error(error.message);
    },
    onSuccess: () => {
      haptic([30, 40, 30]);
      void qc.invalidateQueries({ queryKey: ["rings"] });
    },
  });
  const who = last.data ? n.profiles.find((p) => p.id === last.data!.user_id) : undefined;
  return (
    <section className="ring-card">
      <button
        type="button"
        className="ring-button"
        disabled={call.isPending}
        onClick={() => call.mutate()}
      >
        <Megaphone size={20} aria-hidden="true" />
        <span>METEROS A HELVETICA YA</span>
      </button>
      <small>
        {call.isError
          ? call.error.message
          : call.isSuccess
            ? "¡Aviso enviado a todos!"
            : last.data
              ? `Última llamada: ${who?.display_name || who?.username || "alguien"} ${ago(now - new Date(last.data.created_at).getTime())}`
              : "Avisa a todo el círculo de golpe."}
      </small>
    </section>
  );
}
