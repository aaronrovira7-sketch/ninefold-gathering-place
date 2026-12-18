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

CREATE OR REPLACE FUNCTION public.store_unlock(p_item text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_days integer;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Inicia sesión'; END IF;
  IF now() < timestamptz '2026-12-18 23:00:00+01' THEN RAISE EXCEPTION 'La tienda aún no ha abierto'; END IF;
  v_days := CASE p_item
    WHEN 'anon' THEN 5 WHEN 'absence' THEN 8 WHEN 'banner' THEN 10 WHEN 'audio' THEN 12
    WHEN 'video' THEN 15 WHEN 'fanfic' THEN 18 WHEN 'snaps' THEN 20 WHEN 'emoji' THEN 25
    WHEN 'live' THEN 28 WHEN 'hat' THEN 30 ELSE NULL END;
  IF v_days IS NULL THEN RAISE EXCEPTION 'Función desconocida'; END IF;
  IF public.my_streak() < v_days THEN RAISE EXCEPTION 'Necesitas % días de racha', v_days; END IF;
  INSERT INTO public.store_unlocks(user_id, item) VALUES (auth.uid(), p_item) ON CONFLICT DO NOTHING;
END; $$;
REVOKE ALL ON FUNCTION public.store_unlock(text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.store_unlock(text) TO authenticated;

CREATE OR REPLACE FUNCTION public.check_banner_streak() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF NEW.banner_path IS NOT NULL AND NEW.banner_path IS DISTINCT FROM OLD.banner_path
     AND NOT public.has_unlock('banner') THEN
    RAISE EXCEPTION 'Desbloquea el banner en la tienda de rachas';
  END IF;
  RETURN NEW;
END; $$;

CREATE OR REPLACE FUNCTION public.store_post_anonymous(p_body text) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_id uuid; v_month timestamptz;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Inicia sesión'; END IF;
  IF NOT public.has_unlock('anon') THEN RAISE EXCEPTION 'Desbloquea los posts anónimos en la tienda'; END IF;
  IF length(trim(coalesce(p_body,''))) NOT BETWEEN 1 AND 5000 THEN RAISE EXCEPTION 'Escribe algo (máx. 5000 caracteres)'; END IF;
  v_month := date_trunc('month', now() AT TIME ZONE 'Europe/Madrid') AT TIME ZONE 'Europe/Madrid';
  IF (SELECT count(*) FROM public.store_uses WHERE user_id = auth.uid() AND kind = 'anon' AND created_at >= v_month) >= 3 THEN
    RAISE EXCEPTION 'Ya usaste tus 3 posts anónimos de este mes';
  END IF;
  PERFORM set_config('app.anon_ok', '1', true);
  INSERT INTO public.posts(body, category, anonymous) VALUES (trim(p_body), 'GENERAL', true) RETURNING id INTO v_id;
  PERFORM set_config('app.anon_ok', '', true);
  INSERT INTO public.store_uses(user_id, kind) VALUES (auth.uid(), 'anon');
  RETURN v_id;
END; $$;

CREATE OR REPLACE FUNCTION public.store_remove_absence(p_id uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_week timestamptz;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Inicia sesión'; END IF;
  IF NOT public.has_unlock('absence') THEN RAISE EXCEPTION 'Desbloquea esta función en la tienda'; END IF;
  v_week := date_trunc('week', now() AT TIME ZONE 'Europe/Madrid') AT TIME ZONE 'Europe/Madrid';
  IF EXISTS (SELECT 1 FROM public.store_uses WHERE user_id = auth.uid() AND kind = 'absence' AND created_at >= v_week) THEN
    RAISE EXCEPTION 'Ya quitaste una ausencia esta semana';
  END IF;
  DELETE FROM public.absences WHERE id = p_id AND member_id = auth.uid();
  IF NOT FOUND THEN RAISE EXCEPTION 'Esa ausencia no es tuya'; END IF;
  INSERT INTO public.store_uses(user_id, kind) VALUES (auth.uid(), 'absence');
END; $$;
