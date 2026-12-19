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
CREATE POLICY drop_views_insert ON public.drop_views FOR INSERT TO authenticated
  WITH CHECK (user_id = (select auth.uid()) AND (select public.is_network_member()));
REVOKE ALL ON public.drop_views FROM anon, authenticated;
GRANT SELECT, INSERT ON public.drop_views TO authenticated;
GRANT ALL ON public.drop_views TO service_role;

-- Elecciones de mascota del círculo (cierran el 22-dic-2026 a las 23:59)
CREATE TABLE IF NOT EXISTS public.mascot_names (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL CHECK (char_length(btrim(name)) BETWEEN 2 AND 24),
  proposed_by uuid NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS mascot_names_unique ON public.mascot_names (lower(btrim(name)));
CREATE TABLE IF NOT EXISTS public.mascot_taps (
  name_id uuid NOT NULL REFERENCES public.mascot_names(id) ON DELETE CASCADE,
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(id) ON DELETE CASCADE,
  total integer NOT NULL DEFAULT 0 CHECK (total >= 0),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (name_id, user_id)
);
ALTER TABLE public.mascot_names ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mascot_taps ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS mascot_names_read ON public.mascot_names;
CREATE POLICY mascot_names_read ON public.mascot_names FOR SELECT TO authenticated
  USING ((select public.is_network_member()));
DROP POLICY IF EXISTS mascot_taps_read ON public.mascot_taps;
CREATE POLICY mascot_taps_read ON public.mascot_taps FOR SELECT TO authenticated
  USING ((select public.is_network_member()) AND (
    user_id = (select auth.uid())
    OR now() < timestamptz '2026-12-22 00:00:00+01'
    OR now() >= timestamptz '2026-12-23 00:00:00+01'));
REVOKE ALL ON public.mascot_names, public.mascot_taps FROM anon, authenticated;
GRANT SELECT ON public.mascot_names, public.mascot_taps TO authenticated;
GRANT ALL ON public.mascot_names, public.mascot_taps TO service_role;

CREATE OR REPLACE FUNCTION public.propose_mascot(p_name text) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_id uuid;
BEGIN
  IF NOT public.is_network_member() THEN RAISE EXCEPTION 'No autorizado'; END IF;
  IF now() >= timestamptz '2026-12-23 00:00:00+01' THEN RAISE EXCEPTION 'Las elecciones ya cerraron'; END IF;
  IF (SELECT count(*) FROM public.mascot_names WHERE proposed_by = auth.uid()) >= 3 THEN
    RAISE EXCEPTION 'Ya propusiste tus 3 nombres';
  END IF;
  INSERT INTO public.mascot_names(name) VALUES (btrim(p_name)) RETURNING id INTO v_id;
  RETURN v_id;
EXCEPTION WHEN unique_violation THEN
  RAISE EXCEPTION 'Ese nombre ya está propuesto';
END; $$;
REVOKE ALL ON FUNCTION public.propose_mascot(text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.propose_mascot(text) TO authenticated;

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
