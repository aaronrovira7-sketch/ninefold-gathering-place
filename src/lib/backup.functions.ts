import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export const BACKUP_TABLES = [
  "profiles",
  "user_roles",
  "posts",
  "post_owners",
  "comments",
  "reactions",
  "saved_posts",
  "conversations",
  "conversation_members",
  "messages",
  "message_reactions",
  "saved_messages",
  "polls",
  "poll_options",
  "poll_votes",
  "notifications",
  "dumps",
  "dump_reactions",
  "moods",
  "snaps",
  "snap_reactions",
  "knocks",
  "rings",
  "alerts",
  "absences",
  "apuntes",
  "apunte_recipients",
  "drop_views",
  "mascot_names",
  "mascot_taps",
  "pet",
  "pet_care",
  "pet_daily_claims",
  "pet_drinks",
  "pet_posters",
  "store_unlocks",
  "store_uses",
  "whispers",
  "spotify_accounts",
  "spotify_plays",
] as const;
const PAGE = 1000;
const BUCKET = "network-media";

export const backupNetworkFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    z.discriminatedUnion("action", [
      z.object({ action: z.literal("tables") }),
      z.object({
        action: z.literal("rows"),
        table: z.enum(BACKUP_TABLES),
        page: z.number().int().min(0).max(500),
      }),
      z.object({
        action: z.literal("files"),
        prefix: z.string().max(300),
        offset: z.number().int().min(0),
      }),
      z.object({ action: z.literal("sign"), paths: z.array(z.string().max(500)).min(1).max(20) }),
    ]),
  )
  .handler(async ({ data, context }) => {
    const userId = (context as { userId: string }).userId;
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: profile } = await supabaseAdmin
      .from("profiles")
      .select("username")
      .eq("id", userId)
      .maybeSingle();
    if (profile?.username !== "aaron") throw new Error("Solo el moderador puede hacer copias.");

    if (data.action === "tables") return { tables: [...BACKUP_TABLES] };

    if (data.action === "rows") {
      const from = data.page * PAGE;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const admin = supabaseAdmin as any;
      let res = await admin
        .from(data.table)
        .select("*")
        .order("created_at", { ascending: true })
        .range(from, from + PAGE - 1);
      if (res.error)
        res = await admin
          .from(data.table)
          .select("*")
          .range(from, from + PAGE - 1);
      if (res.error) return { rows: "[]", more: false, skipped: res.error.message as string };
      return {
        rows: JSON.stringify(res.data ?? []),
        more: (res.data?.length ?? 0) === PAGE,
        skipped: "",
      };
    }

    if (data.action === "files") {
      const { data: entries, error } = await supabaseAdmin.storage.from(BUCKET).list(data.prefix, {
        limit: 100,
        offset: data.offset,
        sortBy: { column: "name", order: "asc" },
      });
      if (error) throw new Error(error.message);
      return {
        entries: (entries ?? []).map((e) => ({ name: e.name, isFile: !!e.id })),
        more: (entries?.length ?? 0) === 100,
      };
    }

    const { data: signed, error } = await supabaseAdmin.storage
      .from(BUCKET)
      .createSignedUrls(data.paths, 600);
    if (error) throw new Error(error.message);
    return { urls: (signed ?? []).map((s) => ({ path: s.path ?? "", url: s.signedUrl ?? "" })) };
  });
