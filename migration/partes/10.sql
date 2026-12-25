CREATE FUNCTION public.notify_poll_and_reaction() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$ BEGIN IF TG_TABLE_NAME='polls' THEN INSERT INTO public.notifications(user_id,body) SELECT id,'New poll: '||NEW.question FROM public.profiles WHERE id<>NEW.user_id AND preferences->>'notifications'<>'false'; ELSE INSERT INTO public.notifications(user_id,body) SELECT o.user_id,'Someone reacted to your post' FROM public.post_owners o JOIN public.profiles p ON p.id=o.user_id WHERE o.post_id=NEW.post_id AND o.user_id<>NEW.user_id AND p.preferences->>'notifications'<>'false'; END IF; RETURN NEW; END; $$; REVOKE EXECUTE ON FUNCTION public.notify_poll_and_reaction() FROM PUBLIC,anon,authenticated; CREATE TRIGGER poll_notification AFTER INSERT ON public.polls FOR EACH ROW EXECUTE FUNCTION public.notify_poll_and_reaction(); CREATE TRIGGER reaction_notification AFTER INSERT ON public.reactions FOR EACH ROW EXECUTE FUNCTION public.notify_poll_and_reaction();
ALTER PUBLICATION supabase_realtime ADD TABLE public.conversations,public.conversation_members;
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
