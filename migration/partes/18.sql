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
-- Instantáneas: fotos de cámara con filtros que caducan a las 12 horas
CREATE TABLE IF NOT EXISTS public.snaps (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(id) ON DELETE CASCADE,
  image_path text NOT NULL,
  filter text NOT NULL DEFAULT 'none' CHECK (char_length(filter) <= 30),
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL DEFAULT (now() + interval '12 hours')
);
CREATE OR REPLACE FUNCTION public.force_snap_fields() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
BEGIN
  NEW.user_id := auth.uid();
  NEW.created_at := now();
  NEW.expires_at := now() + interval '12 hours';
  IF NEW.image_path NOT LIKE 'wall/' || auth.uid()::text || '/snaps/%' THEN
    RAISE EXCEPTION 'Ruta de instantánea no válida';
  END IF;
  RETURN NEW;
END $$;
REVOKE EXECUTE ON FUNCTION public.force_snap_fields() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS snaps_force ON public.snaps;
CREATE TRIGGER snaps_force BEFORE INSERT ON public.snaps
  FOR EACH ROW EXECUTE FUNCTION public.force_snap_fields();
ALTER TABLE public.snaps ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS snaps_read ON public.snaps;
DROP POLICY IF EXISTS snaps_add ON public.snaps;
DROP POLICY IF EXISTS snaps_remove ON public.snaps;
