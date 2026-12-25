GRANT EXECUTE ON FUNCTION public.can_download_apunte(uuid) TO authenticated, service_role;

ALTER TABLE public.apuntes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.apunte_recipients ENABLE ROW LEVEL SECURITY;

CREATE POLICY apuntes_read ON public.apuntes
FOR SELECT TO authenticated
USING (public.can_access_apunte(id));

CREATE POLICY apuntes_delete ON public.apuntes
FOR DELETE TO authenticated
USING (owner_id = (SELECT auth.uid()));

CREATE POLICY apunte_recipients_read ON public.apunte_recipients
FOR SELECT TO authenticated
USING (public.can_access_apunte(apunte_id));

CREATE FUNCTION public.create_apunte(
  _id uuid,
  _title text,
  _description text,
  _subject text,
  _file_path text,
  _file_name text,
  _file_type text,
  _file_size bigint,
  _deadline timestamptz,
  _shared_all boolean,
  _recipient_ids uuid[]
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  recipients uuid[];
BEGIN
  IF NOT public.is_network_member() THEN
    RAISE EXCEPTION 'Acceso denegado';
  END IF;
  IF _id IS NULL OR char_length(trim(_title)) NOT BETWEEN 1 AND 120
    OR char_length(_description) > 1000 OR char_length(trim(_subject)) NOT BETWEEN 1 AND 80
    OR char_length(_file_name) NOT BETWEEN 1 AND 255
    OR _file_size <= 0 OR _file_size > 52428800 OR _deadline <= now() THEN
    RAISE EXCEPTION 'Datos del apunte no válidos';
  END IF;
  IF _file_path <> auth.uid()::text || '/' || _id::text || '/' || _file_name THEN
    RAISE EXCEPTION 'Ruta de archivo no válida';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM storage.objects
    WHERE bucket_id = 'apuntes' AND name = _file_path
  ) THEN
    RAISE EXCEPTION 'El archivo todavía no está disponible';
  END IF;
  SELECT COALESCE(array_agg(DISTINCT recipient), '{}'::uuid[])
  INTO recipients
  FROM unnest(COALESCE(_recipient_ids, '{}'::uuid[])) AS recipient
  JOIN public.profiles p ON p.id = recipient
  WHERE recipient <> auth.uid();
  IF NOT _shared_all AND cardinality(recipients) = 0 THEN
    RAISE EXCEPTION 'Elige al menos un destinatario';
  END IF;
  INSERT INTO public.apuntes (
    id, owner_id, title, description, subject, file_path, file_name,
    file_type, file_size, deadline, shared_all
  ) VALUES (
    _id, auth.uid(), trim(_title), trim(_description), trim(_subject),
    _file_path, _file_name, COALESCE(NULLIF(_file_type, ''), 'application/octet-stream'),
    _file_size, _deadline, _shared_all
  );
  IF NOT _shared_all THEN
    INSERT INTO public.apunte_recipients (apunte_id, user_id)
    SELECT _id, recipient FROM unnest(recipients) AS recipient;
  END IF;
  INSERT INTO public.notifications (user_id, body)
  SELECT p.id, 'Nuevo apunte: ' || trim(_title)
  FROM public.profiles p
  WHERE p.id <> auth.uid() AND p.preferences->>'notifications' <> 'false'
    AND (_shared_all OR p.id = ANY(recipients));
  RETURN _id;
END;
$$;
