import type { Database } from "@/integrations/supabase/types";
export const MEMBERS = [
  "sara",
  "andrea",
  "angie",
  "aaron",
  "angeles",
  "ricely",
  "nirvana",
  "sami",
  "isa",
] as const;
export const CATEGORIES = [
  "GENERAL",
  "TEA",
  "BREAKING",
  "CONFESSIONS",
  "RANDOM",
  "HOT TOPICS",
] as const;
export type Profile = Database["public"]["Tables"]["profiles"]["Row"];
export type Post = Database["public"]["Tables"]["posts"]["Row"];
export function memberCredential(username: string) {
  const normalized = username.trim().toLowerCase();
  if (!MEMBERS.some((name) => name === normalized))
    throw new Error("Acceso denegado. Esta identidad no pertenece a la red.");
  return `${normalized}@helvetica.local`;
}
export function passwordIssue(password: string, confirm: string) {
  if (password.length < 8) return "Usa al menos 8 caracteres.";
  if (password !== confirm) return "Las contraseñas no coinciden.";
  return null;
}
export function pageHead(name: string) {
  return {
    meta: [
      { title: `${name} — HELVETICA` },
      {
        name: "description",
        content: "Nueve identidades. Una red privada. Tu círculo, tus secretos.",
      },
      { property: "og:title", content: `${name} — HELVETICA` },
      { property: "og:description", content: "Nueve identidades. Una red privada." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  };
}
