import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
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
        supabase
          .from("messages")
          .select("*")
          .eq("deleted", false)
          .order("created_at", { ascending: false })
          .limit(500),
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
        messages: results[8].data ?? [],
        polls: results[9].data ?? [],
        options: results[10].data ?? [],
        votes: results[11].data ?? [],
        owners: results[12].data ?? [],
        roles: results[13].data ?? [],
      };
    },
    staleTime: 15000,
  });
}
