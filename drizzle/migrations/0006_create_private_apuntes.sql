CREATE TABLE public.apuntes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  title text NOT NULL,
  description text NOT NULL DEFAULT '',
  subject text NOT NULL,
  file_path text NOT NULL UNIQUE,
  file_name text NOT NULL,
  file_type text NOT NULL DEFAULT 'application/octet-stream',
  file_size bigint NOT NULL,
  deadline timestamptz NOT NULL,
  shared_all boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT apuntes_title_length CHECK (char_length(title) BETWEEN 1 AND 120),
  CONSTRAINT apuntes_description_length CHECK (char_length(description) <= 1000),
  CONSTRAINT apuntes_subject_length CHECK (char_length(subject) BETWEEN 1 AND 80),
  CONSTRAINT apuntes_file_name_length CHECK (char_length(file_name) BETWEEN 1 AND 255),
  CONSTRAINT apuntes_file_size_limit CHECK (file_size > 0 AND file_size <= 52428800)
);
GRANT SELECT, DELETE ON public.apuntes TO authenticated;
GRANT ALL ON public.apuntes TO service_role;

CREATE TABLE public.apunte_recipients (
  apunte_id uuid NOT NULL REFERENCES public.apuntes(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  PRIMARY KEY (apunte_id, user_id)
);
GRANT SELECT ON public.apunte_recipients TO authenticated;
GRANT ALL ON public.apunte_recipients TO service_role;

CREATE INDEX apuntes_owner_created_idx ON public.apuntes (owner_id, created_at DESC);
CREATE INDEX apuntes_deadline_idx ON public.apuntes (deadline);
CREATE INDEX apunte_recipients_user_idx ON public.apunte_recipients (user_id, apunte_id);

CREATE FUNCTION public.can_access_apunte(_apunte_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.apuntes a
    WHERE a.id = _apunte_id
      AND (
        a.owner_id = auth.uid()
        OR (
          a.deadline > now()
          AND (
            (a.shared_all AND public.is_network_member())
            OR EXISTS (
              SELECT 1 FROM public.apunte_recipients ar
              WHERE ar.apunte_id = a.id AND ar.user_id = auth.uid()
            )
          )
        )
      )
  )
$$;

CREATE FUNCTION public.can_download_apunte(_apunte_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.apuntes a
    WHERE a.id = _apunte_id
      AND a.deadline > now()
      AND (
        a.owner_id = auth.uid()
        OR (a.shared_all AND public.is_network_member())
        OR EXISTS (
          SELECT 1 FROM public.apunte_recipients ar
          WHERE ar.apunte_id = a.id AND ar.user_id = auth.uid()
        )
      )
  )
$$;

REVOKE EXECUTE ON FUNCTION public.can_access_apunte(uuid) FROM public, anon;
REVOKE EXECUTE ON FUNCTION public.can_download_apunte(uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.can_access_apunte(uuid) TO authenticated, service_role;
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

REVOKE EXECUTE ON FUNCTION public.create_apunte(uuid, text, text, text, text, text, text, bigint, timestamptz, boolean, uuid[]) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.create_apunte(uuid, text, text, text, text, text, text, bigint, timestamptz, boolean, uuid[]) TO authenticated, service_role;

CREATE POLICY apuntes_files_add ON storage.objects
FOR INSERT TO authenticated
WITH CHECK (
  bucket_id = 'apuntes'
  AND public.is_network_member()
  AND split_part(name, '/', 1) = (SELECT auth.uid())::text
);

CREATE POLICY apuntes_files_read ON storage.objects
FOR SELECT TO authenticated
USING (
  bucket_id = 'apuntes'
  AND EXISTS (
    SELECT 1 FROM public.apuntes a
    WHERE a.file_path = storage.objects.name
      AND public.can_download_apunte(a.id)
  )
);

CREATE POLICY apuntes_files_delete ON storage.objects
FOR DELETE TO authenticated
USING (
  bucket_id = 'apuntes'
  AND split_part(name, '/', 1) = (SELECT auth.uid())::text
);

ALTER PUBLICATION supabase_realtime ADD TABLE public.apuntes;