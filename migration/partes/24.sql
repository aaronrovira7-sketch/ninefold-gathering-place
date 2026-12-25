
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
-- Llamada general: alguien avisa a todo el círculo.
CREATE TABLE IF NOT EXISTS public.alerts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(id) ON DELETE CASCADE,
  note text CHECK (note IS NULL OR length(note) <= 80),
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.alerts ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS alerts_read ON public.alerts;
CREATE POLICY alerts_read ON public.alerts FOR SELECT TO authenticated
  USING ((select public.is_network_member()));
REVOKE ALL ON public.alerts FROM anon, authenticated;
GRANT SELECT ON public.alerts TO authenticated;
GRANT ALL ON public.alerts TO service_role;
ALTER PUBLICATION supabase_realtime ADD TABLE public.alerts;

CREATE OR REPLACE FUNCTION public.send_alert(p_note text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF NOT public.is_network_member() THEN RAISE EXCEPTION 'No autorizado'; END IF;
  IF EXISTS (SELECT 1 FROM public.alerts WHERE user_id = auth.uid() AND created_at > now() - interval '30 minutes') THEN
    RAISE EXCEPTION 'Espera un poco: solo puedes llamar a todos cada 30 minutos';
  END IF;
  INSERT INTO public.alerts(note) VALUES (nullif(left(trim(coalesce(p_note,'')), 80), ''));
END; $$;
REVOKE ALL ON FUNCTION public.send_alert(text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.send_alert(text) TO authenticated;
-- Quién vio la caída en directo
CREATE TABLE IF NOT EXISTS public.drop_views (
  day date NOT NULL,
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (day, user_id)
);
ALTER TABLE public.drop_views ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS drop_views_read ON public.drop_views;
CREATE POLICY drop_views_read ON public.drop_views FOR SELECT TO authenticated
  USING ((select public.is_network_member()));
DROP POLICY IF EXISTS drop_views_insert ON public.drop_views;
