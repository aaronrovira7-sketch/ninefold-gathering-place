
CREATE OR REPLACE FUNCTION public.tap_mascot(p_name_id uuid, n integer) RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE result integer;
BEGIN
  IF NOT public.is_network_member() THEN RAISE EXCEPTION 'No autorizado'; END IF;
  IF now() >= timestamptz '2026-12-23 00:00:00+01' THEN RAISE EXCEPTION 'Las elecciones ya cerraron'; END IF;
  INSERT INTO public.mascot_taps(name_id, user_id, total)
  VALUES (p_name_id, auth.uid(), least(greatest(n, 0), 50))
  ON CONFLICT (name_id, user_id) DO UPDATE
    SET total = public.mascot_taps.total + least(greatest(n, 0), 50), updated_at = now()
  RETURNING total INTO result;
  RETURN result;
END; $$;
REVOKE ALL ON FUNCTION public.tap_mascot(uuid, integer) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.tap_mascot(uuid, integer) TO authenticated;
-- Llamada a todos: "¡METEROS A HELVETICA YA!"
CREATE TABLE IF NOT EXISTS public.rings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.rings ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS rings_read ON public.rings;
CREATE POLICY rings_read ON public.rings FOR SELECT TO authenticated
  USING ((select public.is_network_member()));
REVOKE ALL ON public.rings FROM anon, authenticated;
GRANT SELECT ON public.rings TO authenticated;
GRANT ALL ON public.rings TO service_role;

CREATE OR REPLACE FUNCTION public.ring_circle() RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_name text;
BEGIN
  IF NOT public.is_network_member() THEN RAISE EXCEPTION 'No autorizado'; END IF;
  IF EXISTS (SELECT 1 FROM public.rings WHERE created_at > now() - interval '3 minutes') THEN
    RAISE EXCEPTION 'Alguien acaba de llamar. Espera unos minutos';
  END IF;
  IF EXISTS (SELECT 1 FROM public.rings WHERE user_id = auth.uid() AND created_at > now() - interval '30 minutes') THEN
    RAISE EXCEPTION 'Ya has llamado hace poco. Espera 30 minutos';
  END IF;
  SELECT COALESCE(NULLIF(display_name, ''), username) INTO v_name FROM public.profiles WHERE id = auth.uid();
  INSERT INTO public.rings(user_id) VALUES (auth.uid());
  INSERT INTO public.notifications(user_id, body)
    SELECT id, v_name || ': ¡METEROS A HELVETICA YA!' FROM public.profiles WHERE id <> auth.uid();
END; $$;
REVOKE ALL ON FUNCTION public.ring_circle() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.ring_circle() TO authenticated;
