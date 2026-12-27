-- Vídeos en el muro: solo quien haya desbloqueado "video" en la tienda.
ALTER TABLE public.posts ADD COLUMN IF NOT EXISTS video_path text;
CREATE OR REPLACE FUNCTION public.posts_video_guard() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF NEW.video_path IS NOT NULL THEN
    IF NOT public.has_unlock('video') THEN RAISE EXCEPTION 'Desbloquea los vídeos en la tienda'; END IF;
    IF NEW.video_path NOT LIKE 'wall/' || auth.uid()::text || '/video/%' THEN RAISE EXCEPTION 'Vídeo no válido'; END IF;
  END IF;
  RETURN NEW;
END; $$;
DROP TRIGGER IF EXISTS posts_video_guard_trg ON public.posts;
CREATE TRIGGER posts_video_guard_trg BEFORE INSERT ON public.posts FOR EACH ROW EXECUTE FUNCTION public.posts_video_guard();
-- Formatos de vídeo en el bucket privado (si acepta cualquier MIME, se mantiene).
UPDATE storage.buckets
SET allowed_mime_types = CASE
  WHEN allowed_mime_types IS NULL THEN NULL
  ELSE ARRAY(
    SELECT DISTINCT mime
    FROM unnest(allowed_mime_types || ARRAY['video/mp4','video/webm','video/quicktime','video/x-m4v']) AS mime
  )
END
WHERE id = 'network-media';
-- Sin límite propio del bucket (el global de Supabase, 50 MB, sigue aplicando) y MIME abierto para vídeo.
UPDATE storage.buckets SET file_size_limit = NULL, allowed_mime_types = NULL WHERE id = 'network-media';
