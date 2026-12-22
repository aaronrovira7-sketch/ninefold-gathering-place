-- H. PET: necesidades independientes, progresión y nuevas acciones.
ALTER TABLE public.pet
  ADD COLUMN IF NOT EXISTS hunger numeric NOT NULL DEFAULT 80,
  ADD COLUMN IF NOT EXISTS happiness numeric NOT NULL DEFAULT 75,
  ADD COLUMN IF NOT EXISTS cleanliness numeric NOT NULL DEFAULT 90,
  ADD COLUMN IF NOT EXISTS health numeric NOT NULL DEFAULT 100,
  ADD COLUMN IF NOT EXISTS xp integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS level integer NOT NULL DEFAULT 1;

ALTER TABLE public.pet_care DROP CONSTRAINT IF EXISTS pet_care_kind_check;
ALTER TABLE public.pet_care ADD CONSTRAINT pet_care_kind_check
  CHECK (kind IN ('feed','play','warm','wash','train','rest','medicine'));

CREATE OR REPLACE FUNCTION public.care_pet(p_kind text) RETURNS numeric
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  p public.pet%ROWTYPE;
  v_elapsed numeric;
  v_energy numeric;
  v_hunger numeric;
  v_happiness numeric;
  v_cleanliness numeric;
  v_health numeric;
  v_xp integer;
  v_level integer;
  v_gain numeric;
  v_wait interval;
  v_xp_gain integer;
  v_fainted_at timestamptz;
BEGIN
  IF NOT public.is_network_member() THEN RAISE EXCEPTION 'No autorizado'; END IF;
  IF p_kind NOT IN ('feed','play','warm','wash','train','rest','medicine') THEN
    RAISE EXCEPTION 'Acción desconocida';
  END IF;

  SELECT * INTO p FROM public.pet WHERE id = 1 FOR UPDATE;
  v_elapsed := greatest(0, extract(epoch FROM now() - p.updated_at) / 3600);
  v_energy := greatest(0, p.energy - v_elapsed * 100 / 36);
  v_hunger := greatest(0, p.hunger - v_elapsed * 2);
  v_happiness := greatest(0, p.happiness - v_elapsed * 1.25);
  v_cleanliness := greatest(0, p.cleanliness - v_elapsed * 1.1);
  v_health := CASE
    WHEN least(v_hunger, v_happiness, v_cleanliness) < 20
      THEN greatest(0, p.health - v_elapsed * 1.5)
    WHEN least(v_hunger, v_happiness, v_cleanliness) > 65
      THEN least(100, p.health + v_elapsed * 0.35)
    ELSE p.health
  END;

  v_wait := CASE p_kind
    WHEN 'feed' THEN interval '4 hours'
    WHEN 'play' THEN interval '2 hours'
    WHEN 'warm' THEN interval '3 hours'
    WHEN 'wash' THEN interval '3 hours'
    WHEN 'train' THEN interval '8 hours'
    WHEN 'rest' THEN interval '4 hours'
    ELSE interval '12 hours'
  END;
  IF EXISTS (
    SELECT 1 FROM public.pet_care
    WHERE user_id = auth.uid() AND kind = p_kind AND created_at > now() - v_wait
  ) THEN
    RAISE EXCEPTION 'Esta acción aún está en recuperación';
  END IF;

  IF p_kind = 'feed' THEN
    v_hunger := least(100, v_hunger + 34);
    v_happiness := least(100, v_happiness + 3);
    v_energy := least(100, v_energy + 4);
    v_xp_gain := 5;
  ELSIF p_kind = 'play' THEN
    v_happiness := least(100, v_happiness + 24);
    v_hunger := greatest(0, v_hunger - 8);
    v_energy := greatest(0, v_energy - 10);
    v_xp_gain := 8;
  ELSIF p_kind = 'warm' THEN
    v_happiness := least(100, v_happiness + 12);
    v_health := least(100, v_health + 4);
    v_xp_gain := 5;
  ELSIF p_kind = 'wash' THEN
    v_cleanliness := least(100, v_cleanliness + 38);
    v_happiness := least(100, v_happiness + 2);
    v_xp_gain := 6;
  ELSIF p_kind = 'train' THEN
    v_xp_gain := 18;
    v_happiness := least(100, v_happiness + 7);
    v_energy := greatest(0, v_energy - 14);
    v_hunger := greatest(0, v_hunger - 7);
  ELSIF p_kind = 'rest' THEN
    v_energy := least(100, v_energy + 28);
    v_happiness := least(100, v_happiness + 3);
    v_hunger := greatest(0, v_hunger - 3);
    v_xp_gain := 4;
  ELSE
    IF v_health > 92 THEN RAISE EXCEPTION 'No necesita medicina ahora'; END IF;
    v_health := least(100, v_health + 28);
    v_energy := least(100, v_energy + 5);
    v_xp_gain := 3;
  END IF;

  IF v_energy <= 0 THEN
    v_fainted_at := p.updated_at + (p.energy * 36 / 100) * interval '1 hour';
    UPDATE public.pet SET
      best_hours = greatest(best_hours, extract(epoch FROM v_fainted_at - alive_since) / 3600),
      alive_since = now()
    WHERE id = 1;
    v_energy := 0;
  END IF;

  v_xp := p.xp + v_xp_gain;
  v_level := 1 + (v_xp / 100);
  UPDATE public.pet SET
    energy = v_energy,
    hunger = v_hunger,
    happiness = v_happiness,
    cleanliness = v_cleanliness,
    health = v_health,
    xp = v_xp,
    level = v_level,
    updated_at = now()
  WHERE id = 1;

  INSERT INTO public.pet_care(kind) VALUES (p_kind);
  RETURN v_energy;
END;
$$;
REVOKE ALL ON FUNCTION public.care_pet(text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.care_pet(text) TO authenticated;
