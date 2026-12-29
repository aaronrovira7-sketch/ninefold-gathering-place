import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
export function madridDay(date = new Date()) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Madrid",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}
export type DumpRank = {
  id: string;
  username: string;
  best: number;
  current: number;
  total: number;
  rank: number;
};
export function dumpQuery(month: string) {
  return queryOptions({
    queryKey: ["dump", month],
    queryFn: async () => {
      const [photos, ranking] = await Promise.all([
        supabase
          .from("dumps")
          .select("*")
          .gte("day", `${month}-01`)
          .lt("day", nextMonth(month))
          .order("created_at", { ascending: false }),
        supabase.rpc("dump_ranking", { month_start: `${month}-01` }),
      ]);
      if (photos.error || ranking.error)
        throw new Error(photos.error?.message ?? ranking.error?.message);
      return { photos: photos.data ?? [], ranking: (ranking.data ?? []) as unknown as DumpRank[] };
    },
    refetchInterval: 60000,
  });
}
export function nextMonth(month: string) {
  const d = new Date(`${month}-01T12:00:00Z`);
  d.setUTCMonth(d.getUTCMonth() + 1);
  return d.toISOString().slice(0, 10);
}
export function uploadIssue(type: string, size: number) {
  // HEIC/HEIF y GIF se convierten al subir; un tipo vacío (algunos móviles) se deja pasar.
  const ok = ["image/jpeg", "image/png", "image/webp", "image/gif", "image/heic", "image/heif", ""];
  if (!ok.includes(type)) return "Elige una fotografía JPG, PNG, WebP o HEIC.";
  if (size > 10 * 1024 * 1024) return "La fotografía debe ocupar menos de 10 MB.";
  return null;
}
