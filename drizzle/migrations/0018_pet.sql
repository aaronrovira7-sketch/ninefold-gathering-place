-- Mascota viva del círculo: energía que baja con las horas y se recupera entre todos.
CREATE TABLE IF NOT EXISTS public.pet (
  id integer PRIMARY KEY CHECK (id = 1),
  energy numeric NOT NULL DEFAULT 60,
  updated_at timestamptz NOT NULL DEFAULT now(),
  alive_since timestamptz NOT NULL DEFAULT now(),
  best_hours numeric NOT NULL DEFAULT 0
);
INSERT INTO public.pet (id) VALUES (1) ON CONFLICT (id) DO NOTHING;
CREATE TABLE IF NOT EXISTS public.pet_care (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(id) ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN ('feed','play','warm')),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS pet_care_user_idx ON public.pet_care (user_id, kind, created_at DESC);
ALTER TABLE public.pet ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pet_care ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS pet_read ON public.pet;
CREATE POLICY pet_read ON public.pet FOR SELECT TO authenticated USING ((select public.is_network_member()));
DROP POLICY IF EXISTS pet_care_read ON public.pet_care;
CREATE POLICY pet_care_read ON public.pet_care FOR SELECT TO authenticated USING ((select public.is_network_member()));
REVOKE ALL ON public.pet, public.pet_care FROM anon, authenticated;
GRANT SELECT ON public.pet, public.pet_care TO authenticated;
GRANT ALL ON public.pet, public.pet_care TO service_role;

CREATE OR REPLACE FUNCTION public.care_pet(p_kind text) RETURNS numeric
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE p public.pet%ROWTYPE; e numeric; gain numeric; wait interval; fainted_at timestamptz;
BEGIN
  IF NOT public.is_network_member() THEN RAISE EXCEPTION 'No autorizado'; END IF;
  IF p_kind NOT IN ('feed','play','warm') THEN RAISE EXCEPTION 'Acción desconocida'; END IF;
  SELECT * INTO p FROM public.pet WHERE id = 1 FOR UPDATE;
  gain := CASE p_kind WHEN 'feed' THEN 20 WHEN 'warm' THEN 10 ELSE 6 END;
  wait := CASE p_kind WHEN 'feed' THEN interval '6 hours' WHEN 'warm' THEN interval '3 hours' ELSE interval '1 hour' END;
  IF EXISTS (SELECT 1 FROM public.pet_care WHERE user_id = auth.uid() AND kind = p_kind AND created_at > now() - wait) THEN
    RAISE EXCEPTION 'Aún no puedes repetir eso, espera un rato';
  END IF;
  e := p.energy - extract(epoch FROM now() - p.updated_at) / 3600 * 100 / 36;
  IF e <= 0 THEN
    fainted_at := p.updated_at + (p.energy * 36 / 100) * interval '1 hour';
    UPDATE public.pet SET best_hours = greatest(best_hours, extract(epoch FROM fainted_at - alive_since) / 3600),
      alive_since = now() WHERE id = 1;
    e := 0;
  END IF;
  e := least(100, e + gain);
  UPDATE public.pet SET energy = e, updated_at = now() WHERE id = 1;
  INSERT INTO public.pet_care(kind) VALUES (p_kind);
  RETURN e;
END; $$;
REVOKE ALL ON FUNCTION public.care_pet(text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.care_pet(text) TO authenticated;
