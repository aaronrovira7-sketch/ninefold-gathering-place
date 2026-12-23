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
