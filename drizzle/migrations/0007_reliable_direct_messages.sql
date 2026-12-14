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

  INSERT INTO public.conversation_members(conversation_id, user_id)
  SELECT cid, member_id
  FROM (
    SELECT DISTINCT unnest(member_ids) AS member_id
    UNION SELECT (select auth.uid())
  ) AS members;

  RETURN cid;
END;
$function$;

REVOKE ALL ON FUNCTION public.open_conversation(text, uuid[], boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.open_conversation(text, uuid[], boolean) TO authenticated, service_role;