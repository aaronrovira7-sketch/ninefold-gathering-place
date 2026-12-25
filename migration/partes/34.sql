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
-- Permitir los formatos de audio generados por MediaRecorder en el bucket privado.
-- Si el bucket ya acepta cualquier MIME (allowed_mime_types IS NULL), se mantiene esa configuración.
UPDATE storage.buckets
SET allowed_mime_types = CASE
  WHEN allowed_mime_types IS NULL THEN NULL
  ELSE ARRAY(
    SELECT DISTINCT mime
    FROM unnest(allowed_mime_types || ARRAY[
      'audio/webm',
      'audio/mp4',
      'audio/m4a',
      'audio/aac',
      'audio/ogg',
      'audio/mpeg',
      'audio/wav',
      'audio/x-m4a'
    ]) AS mime
  )
END
WHERE id = 'network-media';
