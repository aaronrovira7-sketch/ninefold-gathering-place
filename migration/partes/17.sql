CREATE POLICY spotify_plays_read ON public.spotify_plays FOR SELECT TO authenticated
  USING ((select public.is_network_member()));
CREATE POLICY spotify_plays_add ON public.spotify_plays FOR INSERT TO authenticated
  WITH CHECK ((select public.is_network_member()) AND user_id = (select auth.uid()));
CREATE INDEX spotify_plays_played_at_idx ON public.spotify_plays (played_at DESC);
CREATE INDEX spotify_plays_user_idx ON public.spotify_plays (user_id, played_at DESC);

CREATE OR REPLACE FUNCTION public.spotify_week_chart()
RETURNS jsonb LANGUAGE sql STABLE SET search_path TO '' AS $$
  SELECT coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb) FROM (
    SELECT track_url, max(title) AS title, max(artist) AS artist, max(artwork) AS artwork,
           count(*)::int AS plays, array_agg(DISTINCT user_id) AS listeners
    FROM public.spotify_plays
    WHERE played_at > now() - interval '7 days'
    GROUP BY track_url
    ORDER BY count(DISTINCT user_id) DESC, count(*) DESC, track_url
    LIMIT 10
  ) t
$$;
REVOKE EXECUTE ON FUNCTION public.spotify_week_chart() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.spotify_week_chart() TO authenticated, service_role;
-- Estado de ánimo diario (uno por persona y día, visible para el círculo)
CREATE TABLE IF NOT EXISTS public.moods (
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(id) ON DELETE CASCADE,
  day date NOT NULL DEFAULT ((now() AT TIME ZONE 'Europe/Madrid')::date),
  state text NOT NULL CHECK (state IN (
    'hasta_la_polla','irene','carlos','jesus','charly','gloria','aprobado','suspenso',
    'odio_clase','amo_helvetica','dormir','depre_viva','no_molestar','faltando','cole'
  )),
  subject text NOT NULL DEFAULT '' CHECK (char_length(subject) <= 40),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, day)
);
CREATE OR REPLACE FUNCTION public.force_mood_owner_and_day() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
BEGIN
  NEW.user_id := auth.uid();
  NEW.day := (now() AT TIME ZONE 'Europe/Madrid')::date;
  NEW.updated_at := now();
  RETURN NEW;
END $$;
REVOKE EXECUTE ON FUNCTION public.force_mood_owner_and_day() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS moods_force ON public.moods;
CREATE TRIGGER moods_force BEFORE INSERT OR UPDATE ON public.moods
  FOR EACH ROW EXECUTE FUNCTION public.force_mood_owner_and_day();
ALTER TABLE public.moods ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS moods_read ON public.moods;
DROP POLICY IF EXISTS moods_add ON public.moods;
DROP POLICY IF EXISTS moods_edit ON public.moods;
DROP POLICY IF EXISTS moods_remove ON public.moods;
CREATE POLICY moods_read ON public.moods FOR SELECT TO authenticated
  USING ((select public.is_network_member()));
CREATE POLICY moods_add ON public.moods FOR INSERT TO authenticated
  WITH CHECK ((select public.is_network_member()) AND user_id = (select auth.uid()));
