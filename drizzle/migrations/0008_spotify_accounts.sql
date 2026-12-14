CREATE TABLE public.spotify_accounts (
  user_id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  spotify_user_id text NOT NULL,
  display_name text,
  avatar_url text,
  country text,
  refresh_token text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.spotify_accounts ENABLE ROW LEVEL SECURITY;

CREATE POLICY spotify_accounts_select_own ON public.spotify_accounts
  FOR SELECT TO authenticated
  USING ((select auth.uid()) = user_id);

CREATE POLICY spotify_accounts_insert_own ON public.spotify_accounts
  FOR INSERT TO authenticated
  WITH CHECK ((select auth.uid()) = user_id);

CREATE POLICY spotify_accounts_update_own ON public.spotify_accounts
  FOR UPDATE TO authenticated
  USING ((select auth.uid()) = user_id)
  WITH CHECK ((select auth.uid()) = user_id);

CREATE POLICY spotify_accounts_delete_own ON public.spotify_accounts
  FOR DELETE TO authenticated
  USING ((select auth.uid()) = user_id);
