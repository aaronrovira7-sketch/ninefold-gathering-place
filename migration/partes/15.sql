
  INSERT INTO public.conversation_members(conversation_id, user_id)
  SELECT cid, member_id
  FROM (
    SELECT DISTINCT unnest(member_ids) AS member_id
    UNION SELECT (select auth.uid())
  ) AS members;

  RETURN cid;
END;
$function$;

REVOKE ALL ON FUNCTION public.open_conversation(text, uuid[], boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.open_conversation(text, uuid[], boolean) TO authenticated, service_role;
-- The content of this migration cannot be applied: table public.spotify_accounts and its policies already exist in the database.
-- CREATE TABLE public.spotify_accounts (
--   user_id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
--   spotify_user_id text NOT NULL,
--   display_name text,
--   avatar_url text,
--   country text,
--   refresh_token text NOT NULL,
--   created_at timestamptz NOT NULL DEFAULT now(),
--   updated_at timestamptz NOT NULL DEFAULT now()
-- );
-- 
-- ALTER TABLE public.spotify_accounts ENABLE ROW LEVEL SECURITY;
-- 
-- CREATE POLICY spotify_accounts_select_own ON public.spotify_accounts
--   FOR SELECT TO authenticated
--   USING ((select auth.uid()) = user_id);
-- 
-- CREATE POLICY spotify_accounts_insert_own ON public.spotify_accounts
--   FOR INSERT TO authenticated
--   WITH CHECK ((select auth.uid()) = user_id);
-- 
-- CREATE POLICY spotify_accounts_update_own ON public.spotify_accounts
--   FOR UPDATE TO authenticated
--   USING ((select auth.uid()) = user_id)
--   WITH CHECK ((select auth.uid()) = user_id);
-- 
-- CREATE POLICY spotify_accounts_delete_own ON public.spotify_accounts
--   FOR DELETE TO authenticated
--   USING ((select auth.uid()) = user_id);
CREATE TABLE IF NOT EXISTS public.absences (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  member_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  reported_by uuid NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(id) ON DELETE CASCADE,
  subject text NOT NULL CHECK (subject IN ('Diseño','Procesos Preimpresión','Materiales','IPE','Optativa','Comercialización')),
  day date NOT NULL CHECK (day <= (now() AT TIME ZONE 'Europe/Madrid')::date),
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.absences ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS absences_read ON public.absences;
DROP POLICY IF EXISTS absences_add ON public.absences;
DROP POLICY IF EXISTS absences_moderate ON public.absences;
CREATE POLICY absences_read ON public.absences FOR SELECT TO authenticated
  USING ((select public.is_network_member()));
CREATE POLICY absences_add ON public.absences FOR INSERT TO authenticated
  WITH CHECK (
    (select public.is_network_member())
    AND reported_by = (select auth.uid())
    AND NOT (subject = 'IPE' AND EXISTS (
      SELECT 1 FROM public.profiles p WHERE p.id = member_id
        AND p.username IN ('aaron','andrea','angie','sami','isa','angeles','ricely')
    ))
  );
