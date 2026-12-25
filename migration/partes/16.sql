CREATE POLICY absences_moderate ON public.absences FOR DELETE TO authenticated
  USING ((select public.has_role((select auth.uid()), 'moderator')));
REVOKE ALL ON public.absences FROM anon, authenticated;
GRANT SELECT, DELETE ON public.absences TO authenticated;
GRANT INSERT (member_id, subject, day) ON public.absences TO authenticated;
GRANT ALL ON public.absences TO service_role;
ALTER TABLE public.absences
  ADD COLUMN kind text NOT NULL DEFAULT 'absence' CHECK (kind IN ('absence','late'));
CREATE INDEX IF NOT EXISTS absences_member_day_idx ON public.absences (member_id, day DESC);
CREATE INDEX IF NOT EXISTS absences_reported_by_idx ON public.absences (reported_by);
GRANT INSERT (kind) ON public.absences TO authenticated;

CREATE OR REPLACE FUNCTION public.notify_absence_level()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
DECLARE
  a integer; l integer; after_total integer; before_total integer; lvl text; who text;
BEGIN
  SELECT count(*) FILTER (WHERE kind = 'absence'), count(*) FILTER (WHERE kind = 'late')
    INTO a, l FROM public.absences WHERE member_id = NEW.member_id;
  after_total := a + l / 3;
  IF NEW.kind = 'absence' THEN before_total := (a - 1) + l / 3;
  ELSE before_total := a + (l - 1) / 3; END IF;
  IF after_total = before_total OR after_total NOT IN (6, 15, 20) THEN RETURN NEW; END IF;
  lvl := CASE after_total WHEN 6 THEN 'leve' WHEN 15 THEN 'media' ELSE 'alta' END;
  SELECT coalesce(nullif(display_name, ''), username) INTO who
    FROM public.profiles WHERE id = NEW.member_id;
  INSERT INTO public.notifications (user_id, body)
    SELECT id, 'Puteada ' || lvl || ': ' || who || ' llega a ' || after_total || ' ausencias'
    FROM public.profiles
    WHERE preferences->>'notifications' IS DISTINCT FROM 'false';
  RETURN NEW;
END $$;
REVOKE EXECUTE ON FUNCTION public.notify_absence_level() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS absences_level_notice ON public.absences;
CREATE TRIGGER absences_level_notice AFTER INSERT ON public.absences
  FOR EACH ROW EXECUTE FUNCTION public.notify_absence_level();

CREATE TABLE public.spotify_plays (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(id) ON DELETE CASCADE,
  track_url text NOT NULL CHECK (track_url LIKE 'https://open.spotify.com/%' AND char_length(track_url) <= 300),
  title text NOT NULL CHECK (char_length(title) BETWEEN 1 AND 200),
  artist text NOT NULL DEFAULT '' CHECK (char_length(artist) <= 200),
  artwork text CHECK (artwork IS NULL OR (artwork LIKE 'https://i.scdn.co/%' AND char_length(artwork) <= 300)),
  played_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT ON public.spotify_plays TO authenticated;
GRANT ALL ON public.spotify_plays TO service_role;
ALTER TABLE public.spotify_plays ENABLE ROW LEVEL SECURITY;
