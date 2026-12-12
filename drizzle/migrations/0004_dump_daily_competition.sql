CREATE TABLE public.dumps (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL REFERENCES public.profiles(id), image_path text NOT NULL UNIQUE, image_hash text NOT NULL CHECK(image_hash ~ '^[a-f0-9]{64}$'), day date NOT NULL DEFAULT ((now() AT TIME ZONE 'Europe/Madrid')::date), created_at timestamptz NOT NULL DEFAULT now(), UNIQUE(user_id, day), UNIQUE(image_hash));
GRANT SELECT, INSERT ON public.dumps TO authenticated; GRANT ALL ON public.dumps TO service_role;
ALTER TABLE public.dumps ENABLE ROW LEVEL SECURITY;
CREATE POLICY dump_read ON public.dumps FOR SELECT TO authenticated USING ((SELECT public.is_network_member()));
CREATE POLICY dump_add ON public.dumps FOR INSERT TO authenticated WITH CHECK ((SELECT public.is_network_member()) AND user_id=(SELECT auth.uid()));
CREATE INDEX dumps_day_idx ON public.dumps(day);
CREATE FUNCTION public.validate_dump() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$ BEGIN
NEW.day := (now() AT TIME ZONE 'Europe/Madrid')::date; NEW.created_at := now();
IF NEW.user_id <> auth.uid() OR NEW.image_path NOT LIKE 'wall/' || auth.uid()::text || '/dump/%' OR NOT EXISTS (SELECT 1 FROM storage.objects WHERE bucket_id='network-media' AND name=NEW.image_path) THEN RAISE EXCEPTION 'Fotografía no válida'; END IF;
RETURN NEW; END $$;
REVOKE ALL ON FUNCTION public.validate_dump() FROM PUBLIC;
CREATE TRIGGER dump_validate BEFORE INSERT ON public.dumps FOR EACH ROW EXECUTE FUNCTION public.validate_dump();
CREATE FUNCTION public.dump_ranking(month_start date) RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
WITH days AS (SELECT user_id,day,day - (row_number() OVER (PARTITION BY user_id ORDER BY day))::int AS island FROM public.dumps WHERE day>=date_trunc('month',month_start)::date AND day<(date_trunc('month',month_start)+interval '1 month')::date), runs AS (SELECT user_id,count(*)::int AS length,max(day) AS last_day FROM days GROUP BY user_id,island), scores AS (SELECT p.id,p.username,coalesce((SELECT max(length) FROM runs WHERE user_id=p.id),0) AS best,coalesce((SELECT length FROM runs WHERE user_id=p.id AND last_day >= (now() AT TIME ZONE 'Europe/Madrid')::date-1 ORDER BY last_day DESC LIMIT 1),0) AS current, (SELECT count(*) FROM days WHERE user_id=p.id) AS total FROM public.profiles p), ranked AS (SELECT *,dense_rank() OVER (ORDER BY best DESC) AS rank FROM scores)
SELECT CASE WHEN public.is_network_member() THEN coalesce(jsonb_agg(to_jsonb(ranked) ORDER BY rank,username),'[]'::jsonb) ELSE '[]'::jsonb END FROM ranked;
$$;
REVOKE ALL ON FUNCTION public.dump_ranking(date) FROM PUBLIC; GRANT EXECUTE ON FUNCTION public.dump_ranking(date) TO authenticated;
ALTER PUBLICATION supabase_realtime ADD TABLE public.dumps;