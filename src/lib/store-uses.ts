import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { madridDay } from "./dump";

export const ANON_DAYS = 5;
export const ABSENCE_DAYS = 8;
export const BANNER_DAYS = 10;
export const ANON_PER_MONTH = 3;

/** Usos de la tienda del usuario (si falta la migración, devuelve vacío). */
export function useStoreUses() {
  return useQuery({
    queryKey: ["store-uses"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("store_uses")
        .select("kind,created_at")
        .order("created_at", { ascending: false });
      if (error) return [];
      return data;
    },
    staleTime: 30_000,
  });
}

/** Lunes (Madrid) de la semana de `d` como YYYY-MM-DD. */
export function madridWeekStart(d = new Date()) {
  const day = madridDay(d);
  const date = new Date(`${day}T12:00:00Z`);
  const back = (date.getUTCDay() + 6) % 7;
  date.setUTCDate(date.getUTCDate() - back);
  return date.toISOString().slice(0, 10);
}

export function summarizeUses(uses: Array<{ kind: string; created_at: string }>) {
  const month = madridDay().slice(0, 7);
  const week = madridWeekStart();
  const anonThisMonth = uses.filter(
    (u) => u.kind === "anon" && madridDay(new Date(u.created_at)).slice(0, 7) === month,
  ).length;
  const absenceThisWeek = uses.some(
    (u) => u.kind === "absence" && madridDay(new Date(u.created_at)) >= week,
  );
  return { anonThisMonth, anonLeft: Math.max(0, ANON_PER_MONTH - anonThisMonth), absenceThisWeek };
}

/** Funciones que la persona ha desbloqueado a mano en la tienda. */
export function useStoreUnlocks() {
  const q = useQuery({
    queryKey: ["store-unlocks"],
    queryFn: async () => {
      const { data, error } = await supabase.from("store_unlocks").select("item");
      if (error) return [] as string[];
      return data.map((r) => r.item);
    },
    staleTime: 30_000,
  });
  const set = new Set(q.data ?? []);
  return { has: (id: string) => set.has(id), loading: q.isPending };
}
