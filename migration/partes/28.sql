GRANT EXECUTE ON FUNCTION public.guess_whisper(uuid, uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.inbox_whispers()
RETURNS TABLE(id uuid, body text, created_at timestamptz, tries integer, solved boolean, sender uuid)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT w.id, w.body, w.created_at, w.tries, w.solved, CASE WHEN w.solved THEN w.from_user END
  FROM public.whispers w
  WHERE w.to_user = auth.uid() AND NOT w.hidden AND public.is_network_member()
  ORDER BY w.created_at DESC LIMIT 100;
$$;
REVOKE ALL ON FUNCTION public.inbox_whispers() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.inbox_whispers() TO authenticated;

CREATE OR REPLACE FUNCTION public.sent_whispers()
RETURNS TABLE(id uuid, to_user uuid, body text, created_at timestamptz, tries integer, solved boolean)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT w.id, w.to_user, w.body, w.created_at, w.tries, w.solved
  FROM public.whispers w
  WHERE w.from_user = auth.uid() AND public.is_network_member()
  ORDER BY w.created_at DESC LIMIT 100;
$$;
REVOKE ALL ON FUNCTION public.sent_whispers() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.sent_whispers() TO authenticated;

CREATE OR REPLACE FUNCTION public.whisper_scores()
RETURNS TABLE(user_id uuid, solved bigint, total bigint)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT w.to_user, count(*) FILTER (WHERE w.solved), count(*)
  FROM public.whispers w WHERE public.is_network_member() GROUP BY w.to_user;
$$;
REVOKE ALL ON FUNCTION public.whisper_scores() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.whisper_scores() TO authenticated;

CREATE OR REPLACE FUNCTION public.hide_whisper(p_id uuid) RETURNS void
LANGUAGE sql SECURITY DEFINER SET search_path = '' AS $$
  UPDATE public.whispers SET hidden = true WHERE id = p_id AND to_user = auth.uid();
$$;
REVOKE ALL ON FUNCTION public.hide_whisper(uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.hide_whisper(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.mod_whisper_sender(p_id uuid) RETURNS uuid
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT w.from_user FROM public.whispers w
  WHERE w.id = p_id AND public.has_role(auth.uid(), 'moderator');
$$;
REVOKE ALL ON FUNCTION public.mod_whisper_sender(uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.mod_whisper_sender(uuid) TO authenticated;
-- Mascota viva del círculo: energía que baja con las horas y se recupera entre todos.
CREATE TABLE IF NOT EXISTS public.pet (
  id integer PRIMARY KEY CHECK (id = 1),
  energy numeric NOT NULL DEFAULT 60,
  updated_at timestamptz NOT NULL DEFAULT now(),
  alive_since timestamptz NOT NULL DEFAULT now(),
  best_hours numeric NOT NULL DEFAULT 0
);
INSERT INTO public.pet (id) VALUES (1) ON CONFLICT (id) DO NOTHING;
