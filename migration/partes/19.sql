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
-- Contador de "toc toc" por persona (tienda de rachas)
CREATE TABLE IF NOT EXISTS public.knocks (
  user_id uuid PRIMARY KEY DEFAULT auth.uid() REFERENCES public.profiles(id) ON DELETE CASCADE,
  total integer NOT NULL DEFAULT 0 CHECK (total >= 0),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.knocks ENABLE ROW LEVEL SECURITY;
