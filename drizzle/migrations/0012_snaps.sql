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
-- Pasadas las 12 h ya nadie las ve, aunque la fila siga ahí un rato
CREATE POLICY snaps_read ON public.snaps FOR SELECT TO authenticated
  USING ((select public.is_network_member()) AND expires_at > now());
CREATE POLICY snaps_add ON public.snaps FOR INSERT TO authenticated
  WITH CHECK ((select public.is_network_member()) AND user_id = (select auth.uid()));
CREATE POLICY snaps_remove ON public.snaps FOR DELETE TO authenticated
  USING (user_id = (select auth.uid()));
GRANT SELECT, INSERT, DELETE ON public.snaps TO authenticated;
GRANT ALL ON public.snaps TO service_role;
CREATE INDEX IF NOT EXISTS snaps_user_idx ON public.snaps (user_id, expires_at);

CREATE TABLE IF NOT EXISTS public.snap_reactions (
  snap_id uuid NOT NULL REFERENCES public.snaps(id) ON DELETE CASCADE,
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (snap_id, user_id)
);
ALTER TABLE public.snap_reactions ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS snap_h_read ON public.snap_reactions;
DROP POLICY IF EXISTS snap_h_add ON public.snap_reactions;
DROP POLICY IF EXISTS snap_h_remove ON public.snap_reactions;
CREATE POLICY snap_h_read ON public.snap_reactions FOR SELECT TO authenticated
  USING ((select public.is_network_member()));
CREATE POLICY snap_h_add ON public.snap_reactions FOR INSERT TO authenticated
  WITH CHECK ((select public.is_network_member()) AND user_id = (select auth.uid()));
CREATE POLICY snap_h_remove ON public.snap_reactions FOR DELETE TO authenticated
  USING (user_id = (select auth.uid()));
GRANT SELECT, INSERT, DELETE ON public.snap_reactions TO authenticated;
GRANT ALL ON public.snap_reactions TO service_role;

-- Cada persona puede borrar sus propios ficheros de instantáneas (la app limpia los suyos caducados)
DROP POLICY IF EXISTS snaps_files_delete ON storage.objects;
CREATE POLICY snaps_files_delete ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'network-media'
    AND split_part(name, '/', 1) = 'wall'
    AND split_part(name, '/', 2) = (select auth.uid())::text
    AND split_part(name, '/', 3) = 'snaps');

-- Limpieza de filas caducadas (la puede llamar cualquier miembro; solo borra lo ya caducado)
CREATE OR REPLACE FUNCTION public.purge_expired_snaps() RETURNS void
LANGUAGE sql SECURITY DEFINER SET search_path TO '' AS $$
  DELETE FROM public.snaps WHERE expires_at <= now() - interval '1 hour';
$$;
REVOKE ALL ON FUNCTION public.purge_expired_snaps() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.purge_expired_snaps() TO authenticated;
