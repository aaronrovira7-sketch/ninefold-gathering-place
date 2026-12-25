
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
CREATE OR REPLACE FUNCTION public.open_conversation(title text, member_ids uuid[], room boolean DEFAULT false)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  cid uuid;
  peer uuid;
  pair_key text;
BEGIN
  IF NOT public.is_network_member() THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;

  IF title IS NULL
    OR length(btrim(title)) NOT BETWEEN 1 AND 80
    OR member_ids IS NULL
    OR cardinality(member_ids) < 1
    OR cardinality(member_ids) > 9
    OR (select auth.uid()) = ANY(member_ids)
    OR EXISTS (
      SELECT 1 FROM unnest(member_ids) AS member_id
      WHERE NOT EXISTS (SELECT 1 FROM public.profiles WHERE id = member_id)
    ) THEN
    RAISE EXCEPTION 'Invalid members';
  END IF;

  IF NOT room AND cardinality(member_ids) = 1 THEN
    peer := member_ids[1];
    pair_key := concat_ws(':',
      least((select auth.uid())::text, peer::text),
      greatest((select auth.uid())::text, peer::text)
    );
    PERFORM pg_advisory_xact_lock(hashtextextended(pair_key, 0));

    SELECT c.id INTO cid
    FROM public.conversations AS c
    WHERE c.kind = 'direct'
      AND EXISTS (
        SELECT 1 FROM public.conversation_members AS cm
        WHERE cm.conversation_id = c.id AND cm.user_id = (select auth.uid())
      )
      AND EXISTS (
        SELECT 1 FROM public.conversation_members AS cm
        WHERE cm.conversation_id = c.id AND cm.user_id = peer
      )
      AND (SELECT count(*) FROM public.conversation_members AS cm WHERE cm.conversation_id = c.id) = 2
    ORDER BY c.created_at ASC
    LIMIT 1;

    IF cid IS NOT NULL THEN
      RETURN cid;
    END IF;
  END IF;

  INSERT INTO public.conversations(name, kind, owner_id)
  VALUES (
    btrim(title),
    CASE WHEN room THEN 'room' WHEN cardinality(member_ids) > 1 THEN 'group' ELSE 'direct' END,
    (select auth.uid())
  )
  RETURNING id INTO cid;
