REVOKE ALL ON FUNCTION public.care_pet(text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.care_pet(text) TO authenticated;
-- H. PET: economía compartida y misión diaria individual.
ALTER TABLE public.pet ADD COLUMN IF NOT EXISTS coins integer NOT NULL DEFAULT 0;

CREATE TABLE IF NOT EXISTS public.pet_daily_claims (
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(id) ON DELETE CASCADE,
  day date NOT NULL,
  claimed_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, day)
);
ALTER TABLE public.pet_daily_claims ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS pet_daily_claims_read ON public.pet_daily_claims;
CREATE POLICY pet_daily_claims_read ON public.pet_daily_claims
  FOR SELECT TO authenticated USING (user_id = (select auth.uid()));
REVOKE ALL ON public.pet_daily_claims FROM anon, authenticated;
GRANT SELECT ON public.pet_daily_claims TO authenticated;
GRANT ALL ON public.pet_daily_claims TO service_role;

CREATE OR REPLACE FUNCTION public.reward_pet_care() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_coins integer;
BEGIN
  v_coins := CASE NEW.kind
    WHEN 'feed' THEN 5 WHEN 'play' THEN 4 WHEN 'wash' THEN 4
    WHEN 'train' THEN 8 WHEN 'rest' THEN 3 WHEN 'medicine' THEN 2
    ELSE 3
  END;
  UPDATE public.pet SET coins = coins + v_coins WHERE id = 1;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS pet_care_reward ON public.pet_care;
CREATE TRIGGER pet_care_reward AFTER INSERT ON public.pet_care
  FOR EACH ROW EXECUTE FUNCTION public.reward_pet_care();

CREATE OR REPLACE FUNCTION public.claim_pet_daily() RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  v_day date := (now() AT TIME ZONE 'Europe/Madrid')::date;
  v_start timestamptz;
  v_end timestamptz;
  v_kinds integer;
  v_xp integer;
BEGIN
  IF NOT public.is_network_member() THEN RAISE EXCEPTION 'No autorizado'; END IF;
  v_start := v_day::timestamp AT TIME ZONE 'Europe/Madrid';
  v_end := (v_day + 1)::timestamp AT TIME ZONE 'Europe/Madrid';
  SELECT count(DISTINCT kind)::integer INTO v_kinds
  FROM public.pet_care
  WHERE user_id = auth.uid() AND created_at >= v_start AND created_at < v_end;
  IF v_kinds < 3 THEN RAISE EXCEPTION 'Completa 3 tipos distintos de cuidado hoy'; END IF;
  INSERT INTO public.pet_daily_claims(user_id, day)
  VALUES (auth.uid(), v_day)
  ON CONFLICT DO NOTHING;
  IF NOT FOUND THEN RAISE EXCEPTION 'Ya has cobrado la misión de hoy'; END IF;
  UPDATE public.pet
  SET coins = coins + 25,
      xp = xp + 25,
      level = 1 + ((xp + 25) / 100)
  WHERE id = 1
  RETURNING xp INTO v_xp;
  RETURN v_xp;
END;
$$;
REVOKE ALL ON FUNCTION public.claim_pet_daily() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.claim_pet_daily() TO authenticated;
