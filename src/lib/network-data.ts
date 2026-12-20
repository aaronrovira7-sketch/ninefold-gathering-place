import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { madridDay } from "./dump";

/** YYYY-MM-DD de hace `n` días (hora de Madrid). */
export function daysAgo(n: number, from = madridDay()) {
  const d = new Date(`${from}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() - n);
  return d.toISOString().slice(0, 10);
}

function computeCurrentStreaks(dumps: Array<{ user_id: string; day: string }>, today: string) {
  const yesterdayDate = new Date(`${today}T12:00:00Z`);
  yesterdayDate.setUTCDate(yesterdayDate.getUTCDate() - 1);
  const yesterday = yesterdayDate.toISOString().slice(0, 10);

  const byUser = new Map<string, Set<string>>();
  for (const d of dumps) {
    let set = byUser.get(d.user_id);
    if (!set) {
      set = new Set();
      byUser.set(d.user_id, set);
    }
    set.add(d.day);
  }

  const streaks: Record<string, number> = {};
  for (const [userId, days] of byUser) {
    const start = days.has(today) ? today : days.has(yesterday) ? yesterday : "";
    if (!start) continue;
    let count = 0;
    const cursor = new Date(`${start}T12:00:00Z`);
    while (days.has(cursor.toISOString().slice(0, 10))) {
      count += 1;
      cursor.setUTCDate(cursor.getUTCDate() - 1);
    }
    if (count > 0) streaks[userId] = count;
  }
  return streaks;
}
export function messageActivityQuery() {
  return queryOptions({
    queryKey: ["message-activity"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("messages")
        .select("id,conversation_id,user_id,created_at")
        .eq("deleted", false)
        .order("created_at", { ascending: false })
        .limit(200);
      if (error) throw error;
      return data ?? [];
    },
    staleTime: 15000,
    refetchOnWindowFocus: false,
  });
}

type Resolved<T> = T extends (...args: never[]) => infer R ? Awaited<R> : never;
export type NetworkData = Resolved<ReturnType<typeof networkQuery>["queryFn"]>;

export function networkQuery() {
  return queryOptions({
    queryKey: ["network"],
    queryFn: async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) throw new Error("Inicia sesión.");
      const results = await Promise.all([
        supabase.from("profiles").select("*").order("username"),
        supabase
          .from("posts")
          .select("*")
          .eq("deleted", false)
          .order("created_at", { ascending: false })
          .limit(100),
        supabase.from("comments").select("*").order("created_at").limit(500),
        supabase.from("reactions").select("*").limit(1000),
        supabase.from("saved_posts").select("*"),
        supabase
          .from("conversations")
          .select("*")
          .order("created_at", { ascending: false })
          .limit(100),
        supabase.from("conversation_members").select("*"),
        supabase
          .from("notifications")
          .select("*")
          .order("created_at", { ascending: false })
          .limit(100),
        supabase.from("polls").select("*").order("created_at", { ascending: false }),
        supabase.from("poll_options").select("*"),
        supabase.from("poll_votes").select("*"),
        supabase.from("post_owners").select("*"),
        supabase.from("user_roles").select("*"),
        supabase.from("dumps").select("user_id,day").gte("day", daysAgo(45)),
      ]);
      for (const r of results) if (r.error) throw new Error(r.error.message);
      const today = madridDay();
      return {
        user,
        profiles: results[0].data ?? [],
        posts: results[1].data ?? [],
        comments: results[2].data ?? [],
        reactions: results[3].data ?? [],
        saved: results[4].data ?? [],
        conversations: results[5].data ?? [],
        membership: results[6].data ?? [],
        notifications: results[7].data ?? [],
        polls: results[8].data ?? [],
        options: results[9].data ?? [],
        votes: results[10].data ?? [],
        owners: results[11].data ?? [],
        roles: results[12].data ?? [],
        dumpDays: (results[13].data ?? []) as Array<{ user_id: string; day: string }>,
        streaks: computeCurrentStreaks(
          (results[13].data ?? []) as Array<{ user_id: string; day: string }>,
          today,
        ),
      };
    },
    staleTime: 60000,
    gcTime: 300000,
  });
}
