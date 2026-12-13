import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export const APUNTE_MAX_BYTES = 50 * 1024 * 1024;

export function apuntesQuery() {
  return queryOptions({
    queryKey: ["apuntes"],
    queryFn: async () => {
      const [notes, recipients] = await Promise.all([
        supabase.from("apuntes").select("*").order("created_at", { ascending: false }).limit(200),
        supabase.from("apunte_recipients").select("*"),
      ]);
      if (notes.error) throw new Error(notes.error.message);
      if (recipients.error) throw new Error(recipients.error.message);
      return { notes: notes.data ?? [], recipients: recipients.data ?? [] };
    },
    staleTime: 10000,
    refetchInterval: 30000,
  });
}

export function apunteFileIssue(size: number) {
  if (!Number.isFinite(size) || size <= 0) return "El archivo está vacío.";
  if (size > APUNTE_MAX_BYTES) return "El archivo debe ocupar 50 MB o menos.";
  return null;
}

export function safeApunteFileName(name: string) {
  const extension = /\.[a-zA-Z0-9]{1,12}$/.exec(name)?.[0] ?? "";
  const base = (extension ? name.slice(0, -extension.length) : name)
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9_-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 160);
  return `${base || "archivo"}${extension.toLowerCase()}`;
}

export function formatFileSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1).replace(".0", "")} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1).replace(".0", "")} MB`;
}

export function isApunteExpired(deadline: string, now = new Date()) {
  return Date.parse(deadline) <= now.getTime();
}

export function remainingLabel(deadline: string, now = new Date()) {
  const remaining = Date.parse(deadline) - now.getTime();
  if (remaining <= 0) return "Caducado";
  const minutes = Math.ceil(remaining / 60000);
  if (minutes < 60) return `Quedan ${minutes} min`;
  const hours = Math.ceil(minutes / 60);
  if (hours < 48) return `Quedan ${hours} h`;
  const days = Math.ceil(hours / 24);
  return days === 1 ? "Queda 1 día" : `Quedan ${days} días`;
}

export function defaultApunteDeadline(now = new Date()) {
  const date = new Date(now);
  date.setDate(date.getDate() + 7);
  date.setHours(23, 59, 0, 0);
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 16);
}
