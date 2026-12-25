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
