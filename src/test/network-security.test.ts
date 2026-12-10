import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { beforeAll, describe, expect, it } from "vitest";
const enabled = Boolean(
  process.env["HELVETICA_TEST_PASSWORD"] &&
  process.env["SUPABASE_URL"] &&
  process.env["SUPABASE_PUBLISHABLE_KEY"],
);
describe.skipIf(!enabled)("Live private network permissions", () => {
  let sara: SupabaseClient, isa: SupabaseClient, aaron: SupabaseClient, anonymous: SupabaseClient;
  let saraId = "";
  let isaId = "";
  beforeAll(async () => {
    function client() {
      const key = process.env["SUPABASE_PUBLISHABLE_KEY"]!;
      return createClient(process.env["SUPABASE_URL"]!, key, {
        auth: { persistSession: false, autoRefreshToken: false },
        global: {
          fetch: (input, init) => {
            const h = new Headers(init?.headers);
            if (h.get("Authorization") === `Bearer ${key}`) h.delete("Authorization");
            h.set("apikey", key);
            return fetch(input, { ...init, headers: h });
          },
        },
      });
    }
    sara = client();
    isa = client();
    aaron = client();
    anonymous = client();
    for (const [c, name] of [
      [sara, "sara"],
      [isa, "isa"],
      [aaron, "aaron"],
    ] as const) {
      const { error } = await c.auth.signInWithPassword({
        email: `${name}@helvetica.local`,
        password: process.env["HELVETICA_TEST_PASSWORD"]!,
      });
      if (error) throw error;
    }
    saraId = (await sara.auth.getUser()).data.user!.id;
    isaId = (await isa.auth.getUser()).data.user!.id;
  });
  it("never exposes posts to unsigned visitors", async () => {
    const { data, error } = await anonymous.from("posts").select("id");
    expect(error !== null || data?.length === 0).toBe(true);
  });
  it("blocks editing another member profile", async () => {
    const { data } = await isa
      .from("profiles")
      .update({ bio: "Unauthorized profile write" })
      .eq("id", saraId)
      .select("id");
    expect(data?.length ?? 0).toBe(0);
  });
  it("blocks self-assigned moderation", async () => {
    const { error } = await isa.from("user_roles").insert({ user_id: isaId, role: "moderator" });
    expect(error).not.toBeNull();
  });
  it("hides anonymous authors except from their owner and the selected moderator", async () => {
    const { data: post, error } = await sara
      .from("posts")
      .insert({
        body: "Verification automated anonymous rule",
        category: "CONFESSIONS",
        anonymous: true,
      })
      .select("id,author_id")
      .single();
    expect(error).toBeNull();
    expect(post?.author_id).toBeNull();
    if (!post) throw new Error("Post missing");
    try {
      const { data: ordinary } = await isa
        .from("post_owners")
        .select("user_id")
        .eq("post_id", post.id);
      expect(ordinary).toEqual([]);
      const { data: moderator } = await aaron
        .from("post_owners")
        .select("user_id")
        .eq("post_id", post.id);
      expect(moderator?.[0]?.user_id).toBe(saraId);
    } finally {
      await sara.from("posts").delete().eq("id", post.id);
    }
  });
  it("allows one vote per member and rejects closed-poll votes", async () => {
    const { data: pollId, error } = await sara.rpc("create_poll", {
      question_text: "Verification automated vote rule",
      labels: ["Yes", "No"],
    });
    expect(error).toBeNull();
    if (!pollId) throw new Error("Poll missing");
    const { data: options } = await sara.from("poll_options").select("id").eq("poll_id", pollId);
    const first = options?.[0];
    const second = options?.[1];
    if (!first || !second) throw new Error("Options missing");
    expect(
      (
        await isa
          .from("poll_votes")
          .insert({ poll_id: pollId, option_id: first.id, user_id: isaId })
      ).error,
    ).toBeNull();
    expect(
      (
        await isa
          .from("poll_votes")
          .insert({ poll_id: pollId, option_id: second.id, user_id: isaId })
      ).error,
    ).not.toBeNull();
    await sara.from("polls").update({ closed: true }).eq("id", pollId);
    expect(
      (
        await sara
          .from("poll_votes")
          .insert({ poll_id: pollId, option_id: first.id, user_id: saraId })
      ).error,
    ).not.toBeNull();
  });
});
