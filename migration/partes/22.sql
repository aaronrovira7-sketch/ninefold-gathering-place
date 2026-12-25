
-- Quitar 1 ausencia propia por semana, con 8+ días de racha.
CREATE OR REPLACE FUNCTION public.store_remove_absence(p_id uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_week timestamptz;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Inicia sesión'; END IF;
  IF public.my_streak() < 8 THEN RAISE EXCEPTION 'Necesitas 8 días de racha'; END IF;
  v_week := date_trunc('week', now() AT TIME ZONE 'Europe/Madrid') AT TIME ZONE 'Europe/Madrid';
  IF EXISTS (SELECT 1 FROM public.store_uses WHERE user_id = auth.uid() AND kind = 'absence' AND created_at >= v_week) THEN
    RAISE EXCEPTION 'Ya quitaste una ausencia esta semana';
  END IF;
  DELETE FROM public.absences WHERE id = p_id AND member_id = auth.uid();
  IF NOT FOUND THEN RAISE EXCEPTION 'Esa ausencia no es tuya'; END IF;
  INSERT INTO public.store_uses(user_id, kind) VALUES (auth.uid(), 'absence');
END; $$;
REVOKE ALL ON FUNCTION public.store_remove_absence(uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.store_remove_absence(uuid) TO authenticated;
-- Desbloqueo manual de funciones de la tienda de rachas.
CREATE TABLE IF NOT EXISTS public.store_unlocks (
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(id) ON DELETE CASCADE,
  item text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, item)
);
ALTER TABLE public.store_unlocks ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS store_unlocks_read ON public.store_unlocks;
CREATE POLICY store_unlocks_read ON public.store_unlocks FOR SELECT TO authenticated
  USING (user_id = (select auth.uid()));
REVOKE ALL ON public.store_unlocks FROM anon, authenticated;
GRANT SELECT ON public.store_unlocks TO authenticated;
GRANT ALL ON public.store_unlocks TO service_role;

CREATE OR REPLACE FUNCTION public.has_unlock(p_item text) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT EXISTS (SELECT 1 FROM public.store_unlocks WHERE user_id = auth.uid() AND item = p_item);
$$;
REVOKE ALL ON FUNCTION public.has_unlock(text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.has_unlock(text) TO authenticated;
