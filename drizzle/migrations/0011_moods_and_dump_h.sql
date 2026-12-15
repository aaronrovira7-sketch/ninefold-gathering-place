-- Estado de ánimo diario (uno por persona y día, visible para el círculo)
CREATE TABLE IF NOT EXISTS public.moods (
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(id) ON DELETE CASCADE,
  day date NOT NULL DEFAULT ((now() AT TIME ZONE 'Europe/Madrid')::date),
  state text NOT NULL CHECK (state IN (
    'hasta_la_polla','irene','carlos','jesus','charly','gloria','aprobado','suspenso',
    'odio_clase','amo_helvetica','dormir','depre_viva','no_molestar','faltando','cole'
  )),
  subject text NOT NULL DEFAULT '' CHECK (char_length(subject) <= 40),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, day)
);
CREATE OR REPLACE FUNCTION public.force_mood_owner_and_day() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
BEGIN
  NEW.user_id := auth.uid();
  NEW.day := (now() AT TIME ZONE 'Europe/Madrid')::date;
  NEW.updated_at := now();
  RETURN NEW;
END $$;
REVOKE EXECUTE ON FUNCTION public.force_mood_owner_and_day() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS moods_force ON public.moods;
CREATE TRIGGER moods_force BEFORE INSERT OR UPDATE ON public.moods
  FOR EACH ROW EXECUTE FUNCTION public.force_mood_owner_and_day();
ALTER TABLE public.moods ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS moods_read ON public.moods;
DROP POLICY IF EXISTS moods_add ON public.moods;
DROP POLICY IF EXISTS moods_edit ON public.moods;
DROP POLICY IF EXISTS moods_remove ON public.moods;
CREATE POLICY moods_read ON public.moods FOR SELECT TO authenticated
  USING ((select public.is_network_member()));
CREATE POLICY moods_add ON public.moods FOR INSERT TO authenticated
  WITH CHECK ((select public.is_network_member()) AND user_id = (select auth.uid()));
CREATE POLICY moods_edit ON public.moods FOR UPDATE TO authenticated
  USING (user_id = (select auth.uid())) WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY moods_remove ON public.moods FOR DELETE TO authenticated
  USING (user_id = (select auth.uid()));
GRANT SELECT, INSERT, UPDATE, DELETE ON public.moods TO authenticated;
GRANT ALL ON public.moods TO service_role;
CREATE INDEX IF NOT EXISTS moods_day_idx ON public.moods (day);

-- H en los DUMPs (una por persona y foto)
CREATE TABLE IF NOT EXISTS public.dump_reactions (
  dump_id uuid NOT NULL REFERENCES public.dumps(id) ON DELETE CASCADE,
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (dump_id, user_id)
);
ALTER TABLE public.dump_reactions ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS dump_h_read ON public.dump_reactions;
DROP POLICY IF EXISTS dump_h_add ON public.dump_reactions;
DROP POLICY IF EXISTS dump_h_remove ON public.dump_reactions;
CREATE POLICY dump_h_read ON public.dump_reactions FOR SELECT TO authenticated
  USING ((select public.is_network_member()));
CREATE POLICY dump_h_add ON public.dump_reactions FOR INSERT TO authenticated
  WITH CHECK ((select public.is_network_member()) AND user_id = (select auth.uid()));
CREATE POLICY dump_h_remove ON public.dump_reactions FOR DELETE TO authenticated
  USING (user_id = (select auth.uid()));
GRANT SELECT, INSERT, DELETE ON public.dump_reactions TO authenticated;
GRANT ALL ON public.dump_reactions TO service_role;
CREATE INDEX IF NOT EXISTS dump_reactions_user_idx ON public.dump_reactions (user_id);
