-- Emborrachar a la mascota y pósters para su pared (no toca care_pet).
CREATE TABLE IF NOT EXISTS public.pet_drinks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS pet_drinks_idx ON public.pet_drinks (created_at DESC);
ALTER TABLE public.pet_drinks ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS pet_drinks_read ON public.pet_drinks;
CREATE POLICY pet_drinks_read ON public.pet_drinks FOR SELECT TO authenticated USING ((select public.is_network_member()));
CREATE OR REPLACE FUNCTION public.drink_pet() RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF NOT public.is_network_member() THEN RAISE EXCEPTION 'No autorizado'; END IF;
  IF EXISTS (SELECT 1 FROM public.pet_drinks WHERE user_id = auth.uid() AND created_at > now() - interval '30 minutes') THEN
    RAISE EXCEPTION 'Aún no puedes darle otra copa, espera un rato';
  END IF;
  IF (SELECT count(*) FROM public.pet_drinks WHERE created_at > now() - interval '3 hours') >= 6 THEN
    RAISE EXCEPTION 'Ya va demasiado borracha, déjala dormir';
  END IF;
  INSERT INTO public.pet_drinks(user_id) VALUES (auth.uid());
END; $$;
REVOKE ALL ON public.pet_drinks FROM anon, authenticated;
GRANT SELECT ON public.pet_drinks TO authenticated;
GRANT ALL ON public.pet_drinks TO service_role;
REVOKE ALL ON FUNCTION public.drink_pet() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.drink_pet() TO authenticated;

CREATE TABLE IF NOT EXISTS public.pet_posters (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(id) ON DELETE CASCADE,
  image_path text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.pet_posters ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS pet_posters_read ON public.pet_posters;
CREATE POLICY pet_posters_read ON public.pet_posters FOR SELECT TO authenticated USING ((select public.is_network_member()));
DROP POLICY IF EXISTS pet_posters_add ON public.pet_posters;
CREATE POLICY pet_posters_add ON public.pet_posters FOR INSERT TO authenticated WITH CHECK ((select public.is_network_member()) AND user_id = (select auth.uid()) AND split_part(image_path, '/', 2) = (select auth.uid())::text);
DROP POLICY IF EXISTS pet_posters_del ON public.pet_posters;
CREATE POLICY pet_posters_del ON public.pet_posters FOR DELETE TO authenticated USING (user_id = (select auth.uid()));
REVOKE ALL ON public.pet_posters FROM anon, authenticated;
GRANT SELECT, INSERT, DELETE ON public.pet_posters TO authenticated;
GRANT ALL ON public.pet_posters TO service_role;
-- Notas de voz en el muro: solo quien haya desbloqueado "audio" en la tienda.
ALTER TABLE public.posts ADD COLUMN IF NOT EXISTS audio_path text;
