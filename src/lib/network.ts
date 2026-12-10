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
    throw new Error("Access denied. This identity is not part of the network.");
  return `${normalized}@helvetica.local`;
}
export function passwordIssue(password: string, confirm: string) {
  if (password.length < 8) return "Use at least 8 characters.";
  if (password !== confirm) return "Your passwords do not match.";
  return null;
}
export function pageHead(name: string) {
  return {
    meta: [
      { title: `${name} — HELVETICA` },
      {
        name: "description",
        content: "Nine identities. One private network. Your circle, your secrets.",
      },
      { property: "og:title", content: `${name} — HELVETICA` },
      { property: "og:description", content: "Nine identities. One private network." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  };
}
