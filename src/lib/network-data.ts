import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
export function networkQuery() {
  return queryOptions({
    queryKey: ["network"],
    queryFn: async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) throw new Error("Please sign in.");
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
      ]);
      for (const r of results) if (r.error) throw new Error(r.error.message);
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
      };
    },
    staleTime: 15000,
  });
}
