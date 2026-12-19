-- Susurros: mensajes anónimos entre miembros; el destinatario intenta adivinar quién fue (3 intentos).
CREATE TABLE IF NOT EXISTS public.whispers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  to_user uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  from_user uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  body text NOT NULL CHECK (char_length(btrim(body)) BETWEEN 1 AND 140),
  created_at timestamptz NOT NULL DEFAULT now(),
  tries integer NOT NULL DEFAULT 0,
  solved boolean NOT NULL DEFAULT false,
  hidden boolean NOT NULL DEFAULT false
);
CREATE INDEX IF NOT EXISTS whispers_to_idx ON public.whispers (to_user, created_at DESC);
CREATE INDEX IF NOT EXISTS whispers_from_idx ON public.whispers (from_user, created_at DESC);
ALTER TABLE public.whispers ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.whispers FROM anon, authenticated;
GRANT ALL ON public.whispers TO service_role;

CREATE OR REPLACE FUNCTION public.send_whisper(p_to uuid, p_body text) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_id uuid; v_start timestamptz;
BEGIN
  IF NOT public.is_network_member() THEN RAISE EXCEPTION 'No autorizado'; END IF;
  IF p_to = auth.uid() THEN RAISE EXCEPTION 'No puedes susurrarte a ti'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.profiles WHERE id = p_to) THEN RAISE EXCEPTION 'Esa persona no existe'; END IF;
  v_start := date_trunc('day', now() AT TIME ZONE 'Europe/Madrid') AT TIME ZONE 'Europe/Madrid';
  IF (SELECT count(*) FROM public.whispers WHERE from_user = auth.uid() AND created_at >= v_start) >= 5 THEN
    RAISE EXCEPTION 'Ya enviaste tus 5 susurros de hoy';
  END IF;
  INSERT INTO public.whispers(to_user, from_user, body) VALUES (p_to, auth.uid(), btrim(p_body)) RETURNING id INTO v_id;
  INSERT INTO public.notifications(user_id, body)
  SELECT p_to, 'Alguien te ha dejado un susurro' FROM public.profiles
  WHERE id = p_to AND preferences->>'notifications' <> 'false';
  RETURN v_id;
END; $$;
REVOKE ALL ON FUNCTION public.send_whisper(uuid, text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.send_whisper(uuid, text) TO authenticated;

CREATE OR REPLACE FUNCTION public.guess_whisper(p_id uuid, p_guess uuid) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE w public.whispers%ROWTYPE;
BEGIN
  IF NOT public.is_network_member() THEN RAISE EXCEPTION 'No autorizado'; END IF;
  SELECT * INTO w FROM public.whispers WHERE id = p_id AND to_user = auth.uid() AND NOT hidden FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Susurro no encontrado'; END IF;
  IF w.solved THEN RETURN true; END IF;
  IF w.tries >= 3 THEN RAISE EXCEPTION 'Sin intentos: este susurro se queda en secreto'; END IF;
  UPDATE public.whispers SET tries = tries + 1, solved = (p_guess = from_user) WHERE id = p_id;
  RETURN p_guess = w.from_user;
END; $$;
REVOKE ALL ON FUNCTION public.guess_whisper(uuid, uuid) FROM public, anon;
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
