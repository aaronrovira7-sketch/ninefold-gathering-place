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
