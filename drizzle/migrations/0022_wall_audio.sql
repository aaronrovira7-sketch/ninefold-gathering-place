-- Notas de voz en el muro: solo quien haya desbloqueado "audio" en la tienda.
ALTER TABLE public.posts ADD COLUMN IF NOT EXISTS audio_path text;
CREATE OR REPLACE FUNCTION public.posts_audio_guard() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF NEW.audio_path IS NOT NULL THEN
    IF NOT public.has_unlock('audio') THEN RAISE EXCEPTION 'Desbloquea las notas de voz en la tienda'; END IF;
    IF NEW.audio_path NOT LIKE 'wall/' || auth.uid()::text || '/audio/%' THEN RAISE EXCEPTION 'Audio no válido'; END IF;
  END IF;
  RETURN NEW;
END; $$;
DROP TRIGGER IF EXISTS posts_audio_guard_trg ON public.posts;
CREATE TRIGGER posts_audio_guard_trg BEFORE INSERT ON public.posts FOR EACH ROW EXECUTE FUNCTION public.posts_audio_guard();
