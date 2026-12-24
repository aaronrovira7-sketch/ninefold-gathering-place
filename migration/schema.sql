-- HELVETICA: esquema completo para un Supabase nuevo.
-- Pégalo en SQL Editor de Supabase (en 1 vez; si se queja del tamaño, ve por trozos separados por '-- >>>').
-- >>> bucket de fotos y audios
insert into storage.buckets (id,name,public) values ('network-media','network-media',false) on conflict (id) do nothing;

-- >>> 0000_private_network.sql
CREATE TABLE public.profiles (id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE, username text NOT NULL UNIQUE CHECK (username IN ('sara','andrea','angie','aaron','angeles','ricely','nirvana','sami','isa')), display_name text NOT NULL DEFAULT '', bio text NOT NULL DEFAULT '' CHECK(length(bio)<=500), avatar_path text, status text NOT NULL DEFAULT '', preferences jsonb NOT NULL DEFAULT '{"sound":false,"notifications":true,"presence":true}', last_seen timestamptz, created_at timestamptz NOT NULL DEFAULT now());
CREATE FUNCTION public.is_network_member() RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$ SELECT EXISTS(SELECT 1 FROM public.profiles WHERE id=auth.uid()); $$;
REVOKE ALL ON FUNCTION public.is_network_member() FROM PUBLIC, anon; GRANT EXECUTE ON FUNCTION public.is_network_member() TO authenticated, service_role;
CREATE FUNCTION public.create_network_profile() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$ BEGIN IF NEW.email IN ('sara@helvetica.local','andrea@helvetica.local','angie@helvetica.local','aaron@helvetica.local','angeles@helvetica.local','ricely@helvetica.local','nirvana@helvetica.local','sami@helvetica.local','isa@helvetica.local') THEN INSERT INTO public.profiles(id,username,display_name) VALUES(NEW.id,split_part(NEW.email,'@',1),split_part(NEW.email,'@',1)); END IF; RETURN NEW; END; $$;
CREATE TRIGGER network_profile_signup AFTER INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION public.create_network_profile();
INSERT INTO public.profiles(id,username,display_name) SELECT id,split_part(email,'@',1),split_part(email,'@',1) FROM auth.users WHERE email IN ('sara@helvetica.local','andrea@helvetica.local','angie@helvetica.local','aaron@helvetica.local','angeles@helvetica.local','ricely@helvetica.local','nirvana@helvetica.local','sami@helvetica.local','isa@helvetica.local');
GRANT SELECT,UPDATE ON public.profiles TO authenticated; GRANT ALL ON public.profiles TO service_role; ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY profiles_read ON public.profiles FOR SELECT TO authenticated USING ((select public.is_network_member()));
CREATE POLICY profiles_edit ON public.profiles FOR UPDATE TO authenticated USING(id=(select auth.uid())) WITH CHECK(id=(select auth.uid()));
REVOKE UPDATE ON public.profiles FROM authenticated; GRANT UPDATE(display_name,bio,avatar_path,status,preferences,last_seen) ON public.profiles TO authenticated;
CREATE TABLE public.posts(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),author_id uuid REFERENCES public.profiles(id),body text NOT NULL CHECK(length(body) BETWEEN 1 AND 5000),category text NOT NULL DEFAULT 'GENERAL' CHECK(category IN ('GENERAL','TEA','BREAKING','CONFESSIONS','RANDOM','HOT TOPICS')),anonymous boolean NOT NULL DEFAULT false,image_path text,created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE public.post_owners(post_id uuid PRIMARY KEY REFERENCES public.posts(id) ON DELETE CASCADE,user_id uuid NOT NULL REFERENCES public.profiles(id));
CREATE FUNCTION public.protect_post_author() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$ BEGIN IF auth.uid() IS NULL OR NOT EXISTS(SELECT 1 FROM public.profiles WHERE id=auth.uid()) THEN RAISE EXCEPTION 'Private network only'; END IF; IF NEW.anonymous AND NEW.category<>'CONFESSIONS' THEN RAISE EXCEPTION 'Only confessions may be anonymous'; END IF; NEW.author_id=CASE WHEN NEW.anonymous THEN NULL ELSE auth.uid() END; RETURN NEW; END; $$;
CREATE TRIGGER protect_post BEFORE INSERT ON public.posts FOR EACH ROW EXECUTE FUNCTION public.protect_post_author();
CREATE FUNCTION public.record_post_owner() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$ BEGIN INSERT INTO public.post_owners(post_id,user_id) VALUES(NEW.id,auth.uid()); RETURN NEW; END; $$;
CREATE TRIGGER record_owner AFTER INSERT ON public.posts FOR EACH ROW EXECUTE FUNCTION public.record_post_owner();
CREATE TABLE public.comments(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),post_id uuid NOT NULL REFERENCES public.posts(id) ON DELETE CASCADE,user_id uuid NOT NULL REFERENCES public.profiles(id),body text NOT NULL CHECK(length(body) BETWEEN 1 AND 2000),parent_id uuid REFERENCES public.comments(id),created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE public.reactions(post_id uuid NOT NULL REFERENCES public.posts(id) ON DELETE CASCADE,user_id uuid NOT NULL REFERENCES public.profiles(id),emoji text NOT NULL DEFAULT '♥',PRIMARY KEY(post_id,user_id));
CREATE TABLE public.saved_posts(post_id uuid NOT NULL REFERENCES public.posts(id) ON DELETE CASCADE,user_id uuid NOT NULL REFERENCES public.profiles(id),PRIMARY KEY(post_id,user_id));
CREATE TABLE public.conversations(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),name text NOT NULL CHECK(length(name) BETWEEN 1 AND 80),description text NOT NULL DEFAULT '',kind text NOT NULL DEFAULT 'direct' CHECK(kind IN ('direct','group','room')),owner_id uuid NOT NULL REFERENCES public.profiles(id),created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE public.conversation_members(conversation_id uuid NOT NULL REFERENCES public.conversations(id) ON DELETE CASCADE,user_id uuid NOT NULL REFERENCES public.profiles(id),last_read_at timestamptz NOT NULL DEFAULT now(),PRIMARY KEY(conversation_id,user_id));
CREATE FUNCTION public.my_conversations() RETURNS SETOF uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$ SELECT conversation_id FROM public.conversation_members WHERE user_id=auth.uid(); $$;
REVOKE ALL ON FUNCTION public.my_conversations() FROM PUBLIC,anon; GRANT EXECUTE ON FUNCTION public.my_conversations() TO authenticated,service_role;
CREATE TABLE public.messages(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),conversation_id uuid NOT NULL REFERENCES public.conversations(id) ON DELETE CASCADE,user_id uuid NOT NULL REFERENCES public.profiles(id),body text NOT NULL DEFAULT '' CHECK(length(body)<=4000),image_path text,reply_to uuid REFERENCES public.messages(id),created_at timestamptz NOT NULL DEFAULT now(),CHECK(body<>'' OR image_path IS NOT NULL));
CREATE TABLE public.polls(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),user_id uuid NOT NULL REFERENCES public.profiles(id),question text NOT NULL CHECK(length(question) BETWEEN 1 AND 250),closed boolean NOT NULL DEFAULT false,created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE public.poll_options(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),poll_id uuid NOT NULL REFERENCES public.polls(id) ON DELETE CASCADE,label text NOT NULL CHECK(length(label) BETWEEN 1 AND 150),UNIQUE(id,poll_id));
CREATE TABLE public.poll_votes(poll_id uuid NOT NULL REFERENCES public.polls(id) ON DELETE CASCADE,option_id uuid NOT NULL,user_id uuid NOT NULL REFERENCES public.profiles(id),PRIMARY KEY(poll_id,user_id),FOREIGN KEY(option_id,poll_id) REFERENCES public.poll_options(id,poll_id));
CREATE TABLE public.notifications(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),user_id uuid NOT NULL REFERENCES public.profiles(id),body text NOT NULL,read boolean NOT NULL DEFAULT false,created_at timestamptz NOT NULL DEFAULT now());
CREATE FUNCTION public.notify_network() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$ BEGIN IF TG_TABLE_NAME='posts' THEN INSERT INTO public.notifications(user_id,body) SELECT id,'New '||lower(NEW.category)||' post on The Wall' FROM public.profiles WHERE id<>auth.uid(); ELSIF TG_TABLE_NAME='messages' THEN INSERT INTO public.notifications(user_id,body) SELECT user_id,'New private message' FROM public.conversation_members WHERE conversation_id=NEW.conversation_id AND user_id<>NEW.user_id; ELSIF TG_TABLE_NAME='comments' THEN INSERT INTO public.notifications(user_id,body) SELECT user_id,'New reply to your post' FROM public.post_owners WHERE post_id=NEW.post_id AND user_id<>NEW.user_id; END IF; RETURN NEW; END; $$;
CREATE TRIGGER post_notification AFTER INSERT ON public.posts FOR EACH ROW EXECUTE FUNCTION public.notify_network(); CREATE TRIGGER message_notification AFTER INSERT ON public.messages FOR EACH ROW EXECUTE FUNCTION public.notify_network(); CREATE TRIGGER comment_notification AFTER INSERT ON public.comments FOR EACH ROW EXECUTE FUNCTION public.notify_network();
CREATE FUNCTION public.open_conversation(title text,member_ids uuid[],room boolean DEFAULT false) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$ DECLARE cid uuid; BEGIN IF NOT public.is_network_member() THEN RAISE EXCEPTION 'Unauthorized'; END IF; IF length(title) NOT BETWEEN 1 AND 80 OR cardinality(member_ids)>9 OR EXISTS(SELECT 1 FROM unnest(member_ids) x WHERE NOT EXISTS(SELECT 1 FROM public.profiles WHERE id=x)) THEN RAISE EXCEPTION 'Invalid members'; END IF; INSERT INTO public.conversations(name,kind,owner_id) VALUES(title,CASE WHEN room THEN 'room' WHEN cardinality(member_ids)>1 THEN 'group' ELSE 'direct' END,auth.uid()) RETURNING id INTO cid; INSERT INTO public.conversation_members(conversation_id,user_id) SELECT cid,x FROM (SELECT DISTINCT unnest(member_ids) x UNION SELECT auth.uid()) q; RETURN cid; END; $$;
REVOKE ALL ON FUNCTION public.open_conversation(text,uuid[],boolean) FROM PUBLIC,anon; GRANT EXECUTE ON FUNCTION public.open_conversation(text,uuid[],boolean) TO authenticated;
DO $$ DECLARE t text; BEGIN FOREACH t IN ARRAY ARRAY['posts','post_owners','comments','reactions','saved_posts','conversations','conversation_members','messages','polls','poll_options','poll_votes','notifications'] LOOP EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON public.%I TO authenticated',t); EXECUTE format('GRANT ALL ON public.%I TO service_role',t); EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY',t); END LOOP; END $$;
CREATE POLICY posts_read ON public.posts FOR SELECT TO authenticated USING((select public.is_network_member())); CREATE POLICY posts_add ON public.posts FOR INSERT TO authenticated WITH CHECK((select public.is_network_member())); CREATE POLICY posts_remove ON public.posts FOR DELETE TO authenticated USING(id IN (SELECT post_id FROM public.post_owners WHERE user_id=(select auth.uid())));
CREATE POLICY owners_read ON public.post_owners FOR SELECT TO authenticated USING(user_id=(select auth.uid()));
CREATE POLICY comments_read ON public.comments FOR SELECT TO authenticated USING((select public.is_network_member())); CREATE POLICY comments_add ON public.comments FOR INSERT TO authenticated WITH CHECK(user_id=(select auth.uid()) AND (select public.is_network_member())); CREATE POLICY comments_remove ON public.comments FOR DELETE TO authenticated USING(user_id=(select auth.uid()));
CREATE POLICY reactions_read ON public.reactions FOR SELECT TO authenticated USING((select public.is_network_member())); CREATE POLICY reactions_add ON public.reactions FOR INSERT TO authenticated WITH CHECK(user_id=(select auth.uid()) AND (select public.is_network_member())); CREATE POLICY reactions_remove ON public.reactions FOR DELETE TO authenticated USING(user_id=(select auth.uid()));
CREATE POLICY saved_read ON public.saved_posts FOR SELECT TO authenticated USING(user_id=(select auth.uid())); CREATE POLICY saved_add ON public.saved_posts FOR INSERT TO authenticated WITH CHECK(user_id=(select auth.uid()) AND (select public.is_network_member())); CREATE POLICY saved_remove ON public.saved_posts FOR DELETE TO authenticated USING(user_id=(select auth.uid()));
CREATE POLICY conversations_read ON public.conversations FOR SELECT TO authenticated USING(id IN(select public.my_conversations()) OR (kind='room' AND (select public.is_network_member()))); CREATE POLICY conversations_edit ON public.conversations FOR UPDATE TO authenticated USING(owner_id=(select auth.uid())) WITH CHECK(owner_id=(select auth.uid()));
CREATE POLICY members_read ON public.conversation_members FOR SELECT TO authenticated USING(conversation_id IN(select public.my_conversations())); CREATE POLICY members_edit ON public.conversation_members FOR UPDATE TO authenticated USING(user_id=(select auth.uid())) WITH CHECK(user_id=(select auth.uid())); REVOKE UPDATE ON public.conversation_members FROM authenticated; GRANT UPDATE(last_read_at) ON public.conversation_members TO authenticated;
CREATE POLICY members_join ON public.conversation_members FOR INSERT TO authenticated WITH CHECK(user_id=(select auth.uid()) AND conversation_id IN(SELECT id FROM public.conversations WHERE kind='room')); CREATE POLICY members_leave ON public.conversation_members FOR DELETE TO authenticated USING(user_id=(select auth.uid()));
CREATE POLICY messages_read ON public.messages FOR SELECT TO authenticated USING(conversation_id IN(select public.my_conversations())); CREATE POLICY messages_add ON public.messages FOR INSERT TO authenticated WITH CHECK(user_id=(select auth.uid()) AND conversation_id IN(select public.my_conversations())); CREATE POLICY messages_remove ON public.messages FOR DELETE TO authenticated USING(user_id=(select auth.uid()) AND conversation_id IN(select public.my_conversations()));
CREATE POLICY polls_read ON public.polls FOR SELECT TO authenticated USING((select public.is_network_member())); CREATE POLICY polls_add ON public.polls FOR INSERT TO authenticated WITH CHECK(user_id=(select auth.uid()) AND (select public.is_network_member())); CREATE POLICY polls_edit ON public.polls FOR UPDATE TO authenticated USING(user_id=(select auth.uid())) WITH CHECK(user_id=(select auth.uid()));
CREATE POLICY options_read ON public.poll_options FOR SELECT TO authenticated USING((select public.is_network_member())); CREATE POLICY options_add ON public.poll_options FOR INSERT TO authenticated WITH CHECK(poll_id IN(SELECT id FROM public.polls WHERE user_id=(select auth.uid()) AND NOT closed));
CREATE POLICY votes_read ON public.poll_votes FOR SELECT TO authenticated USING((select public.is_network_member())); CREATE POLICY votes_add ON public.poll_votes FOR INSERT TO authenticated WITH CHECK(user_id=(select auth.uid()) AND poll_id IN(SELECT id FROM public.polls WHERE NOT closed));
CREATE POLICY notifications_read ON public.notifications FOR SELECT TO authenticated USING(user_id=(select auth.uid())); CREATE POLICY notifications_edit ON public.notifications FOR UPDATE TO authenticated USING(user_id=(select auth.uid())) WITH CHECK(user_id=(select auth.uid())); REVOKE UPDATE ON public.notifications FROM authenticated; GRANT UPDATE(read) ON public.notifications TO authenticated;
CREATE INDEX posts_created_idx ON public.posts(created_at DESC); CREATE INDEX posts_author_idx ON public.posts(author_id); CREATE INDEX owners_user_idx ON public.post_owners(user_id); CREATE INDEX comments_post_idx ON public.comments(post_id,created_at); CREATE INDEX comments_user_idx ON public.comments(user_id); CREATE INDEX comments_parent_idx ON public.comments(parent_id); CREATE INDEX reactions_user_idx ON public.reactions(user_id); CREATE INDEX saved_user_idx ON public.saved_posts(user_id); CREATE INDEX conversations_owner_idx ON public.conversations(owner_id); CREATE INDEX members_user_idx ON public.conversation_members(user_id,conversation_id); CREATE INDEX messages_conversation_idx ON public.messages(conversation_id,created_at); CREATE INDEX messages_user_idx ON public.messages(user_id); CREATE INDEX messages_reply_idx ON public.messages(reply_to); CREATE INDEX polls_user_idx ON public.polls(user_id); CREATE INDEX options_poll_idx ON public.poll_options(poll_id); CREATE INDEX votes_option_idx ON public.poll_votes(option_id,poll_id); CREATE INDEX votes_user_idx ON public.poll_votes(user_id); CREATE INDEX notifications_user_idx ON public.notifications(user_id,created_at DESC);
ALTER PUBLICATION supabase_realtime ADD TABLE public.posts,public.comments,public.reactions,public.messages,public.poll_votes,public.notifications,public.profiles;
CREATE POLICY media_read ON storage.objects FOR SELECT TO authenticated USING(bucket_id='network-media' AND (select public.is_network_member()) AND (split_part(name,'/',1) IN ('wall','avatars') OR split_part(name,'/',1) IN (SELECT public.my_conversations()::text)));
CREATE POLICY media_add ON storage.objects FOR INSERT TO authenticated WITH CHECK(bucket_id='network-media' AND (select public.is_network_member()) AND split_part(name,'/',2)=(select auth.uid())::text AND (split_part(name,'/',1) IN ('wall','avatars') OR split_part(name,'/',1) IN (SELECT public.my_conversations()::text)));

-- >>> 0001_network_security_and_live_updates.sql
REVOKE EXECUTE ON FUNCTION public.create_network_profile(),public.notify_network(),public.protect_post_author(),public.record_post_owner() FROM PUBLIC,anon,authenticated;
REVOKE UPDATE ON public.conversations FROM authenticated; GRANT UPDATE(name,description) ON public.conversations TO authenticated;
REVOKE UPDATE ON public.polls FROM authenticated; GRANT UPDATE(closed) ON public.polls TO authenticated;
ALTER TABLE public.posts ADD COLUMN deleted boolean NOT NULL DEFAULT false;
ALTER TABLE public.messages ADD COLUMN deleted boolean NOT NULL DEFAULT false;
CREATE POLICY posts_soft_delete ON public.posts FOR UPDATE TO authenticated USING(id IN(SELECT post_id FROM public.post_owners WHERE user_id=(select auth.uid()))) WITH CHECK(id IN(SELECT post_id FROM public.post_owners WHERE user_id=(select auth.uid())));
GRANT UPDATE(deleted) ON public.posts TO authenticated;
CREATE POLICY messages_soft_delete ON public.messages FOR UPDATE TO authenticated USING(user_id=(select auth.uid()) AND conversation_id IN(select public.my_conversations())) WITH CHECK(user_id=(select auth.uid()) AND conversation_id IN(select public.my_conversations()));
REVOKE UPDATE ON public.messages FROM authenticated; GRANT UPDATE(deleted) ON public.messages TO authenticated;
CREATE TABLE public.message_reactions(message_id uuid NOT NULL REFERENCES public.messages(id) ON DELETE CASCADE,user_id uuid NOT NULL REFERENCES public.profiles(id),emoji text NOT NULL CHECK(emoji IN ('♥','😂','🔥','👀')),PRIMARY KEY(message_id,user_id));
CREATE TABLE public.saved_messages(message_id uuid NOT NULL REFERENCES public.messages(id) ON DELETE CASCADE,user_id uuid NOT NULL REFERENCES public.profiles(id),PRIMARY KEY(message_id,user_id));
GRANT SELECT,INSERT,DELETE ON public.message_reactions,public.saved_messages TO authenticated; GRANT ALL ON public.message_reactions,public.saved_messages TO service_role;
ALTER TABLE public.message_reactions ENABLE ROW LEVEL SECURITY; ALTER TABLE public.saved_messages ENABLE ROW LEVEL SECURITY;
CREATE POLICY mr_read ON public.message_reactions FOR SELECT TO authenticated USING(message_id IN(SELECT id FROM public.messages WHERE conversation_id IN(select public.my_conversations())));
CREATE POLICY mr_add ON public.message_reactions FOR INSERT TO authenticated WITH CHECK(user_id=(select auth.uid()) AND message_id IN(SELECT id FROM public.messages WHERE conversation_id IN(select public.my_conversations())));
CREATE POLICY mr_remove ON public.message_reactions FOR DELETE TO authenticated USING(user_id=(select auth.uid()));
CREATE POLICY sm_read ON public.saved_messages FOR SELECT TO authenticated USING(user_id=(select auth.uid()));
CREATE POLICY sm_add ON public.saved_messages FOR INSERT TO authenticated WITH CHECK(user_id=(select auth.uid()) AND message_id IN(SELECT id FROM public.messages WHERE conversation_id IN(select public.my_conversations())));
CREATE POLICY sm_remove ON public.saved_messages FOR DELETE TO authenticated USING(user_id=(select auth.uid()));
CREATE INDEX mr_user_idx ON public.message_reactions(user_id); CREATE INDEX sm_user_idx ON public.saved_messages(user_id);
CREATE FUNCTION public.check_profile_lengths() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$ BEGIN IF length(NEW.display_name)>80 OR length(NEW.status)>100 THEN RAISE EXCEPTION 'Profile fields are too long'; END IF; RETURN NEW; END; $$;
CREATE TRIGGER profile_lengths BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.check_profile_lengths();
CREATE OR REPLACE FUNCTION public.protect_post_author() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$ BEGIN IF auth.uid() IS NULL OR NOT EXISTS(SELECT 1 FROM public.profiles WHERE id=auth.uid()) THEN RAISE EXCEPTION 'Private network only'; END IF; IF NEW.anonymous AND NEW.category<>'CONFESSIONS' THEN RAISE EXCEPTION 'Only confessions may be anonymous'; END IF; IF NEW.anonymous AND NEW.image_path IS NOT NULL THEN RAISE EXCEPTION 'Anonymous confessions must be text only to protect your identity'; END IF; NEW.author_id=CASE WHEN NEW.anonymous THEN NULL ELSE auth.uid() END; RETURN NEW; END; $$;
CREATE OR REPLACE FUNCTION public.notify_network() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$ BEGIN IF TG_TABLE_NAME='posts' THEN INSERT INTO public.notifications(user_id,body) SELECT id,'New '||lower(NEW.category)||' post on The Wall' FROM public.profiles WHERE id<>auth.uid() AND preferences->>'notifications'<>'false'; ELSIF TG_TABLE_NAME='messages' THEN INSERT INTO public.notifications(user_id,body) SELECT cm.user_id,'New private message' FROM public.conversation_members cm JOIN public.profiles p ON p.id=cm.user_id WHERE cm.conversation_id=NEW.conversation_id AND cm.user_id<>NEW.user_id AND p.preferences->>'notifications'<>'false'; ELSIF TG_TABLE_NAME='comments' THEN INSERT INTO public.notifications(user_id,body) SELECT o.user_id,'New reply to your post' FROM public.post_owners o JOIN public.profiles p ON p.id=o.user_id WHERE o.post_id=NEW.post_id AND o.user_id<>NEW.user_id AND p.preferences->>'notifications'<>'false'; END IF; RETURN NEW; END; $$;
REVOKE EXECUTE ON FUNCTION public.check_profile_lengths() FROM PUBLIC,anon,authenticated;
ALTER PUBLICATION supabase_realtime ADD TABLE public.polls,public.message_reactions;
CREATE POLICY typing_read ON realtime.messages FOR SELECT TO authenticated USING(realtime.topic() IN(SELECT 'typing-'||public.my_conversations()::text));
CREATE POLICY typing_write ON realtime.messages FOR INSERT TO authenticated WITH CHECK(realtime.topic() IN(SELECT 'typing-'||public.my_conversations()::text));

-- >>> 0002_protected_moderator.sql
CREATE TYPE public.app_role AS ENUM('moderator'); CREATE TABLE public.user_roles(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,role public.app_role NOT NULL,UNIQUE(user_id,role)); GRANT SELECT ON public.user_roles TO authenticated; GRANT ALL ON public.user_roles TO service_role; ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY; CREATE POLICY roles_read ON public.user_roles FOR SELECT TO authenticated USING(user_id=(select auth.uid())); INSERT INTO public.user_roles(user_id,role) SELECT id,'moderator' FROM public.profiles WHERE username='aaron';
CREATE FUNCTION public.has_role(_user_id uuid,_role public.app_role) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$ SELECT EXISTS(SELECT 1 FROM public.user_roles WHERE user_id=_user_id AND role=_role); $$; REVOKE EXECUTE ON FUNCTION public.has_role(uuid,public.app_role) FROM PUBLIC,anon; GRANT EXECUTE ON FUNCTION public.has_role(uuid,public.app_role) TO authenticated,service_role;
ALTER POLICY owners_read ON public.post_owners USING(user_id=(select auth.uid()) OR (select public.has_role((select auth.uid()),'moderator')));
ALTER POLICY posts_soft_delete ON public.posts USING(id IN(SELECT post_id FROM public.post_owners WHERE user_id=(select auth.uid())) OR (select public.has_role((select auth.uid()),'moderator'))) WITH CHECK(id IN(SELECT post_id FROM public.post_owners WHERE user_id=(select auth.uid())) OR (select public.has_role((select auth.uid()),'moderator')));
ALTER POLICY posts_remove ON public.posts USING(id IN(SELECT post_id FROM public.post_owners WHERE user_id=(select auth.uid())) OR (select public.has_role((select auth.uid()),'moderator')));

-- >>> 0003_room_management_and_poll_creation.sql
CREATE FUNCTION public.create_poll(question_text text,labels text[]) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$ DECLARE pid uuid; BEGIN IF NOT public.is_network_member() THEN RAISE EXCEPTION 'Unauthorized'; END IF; IF length(trim(question_text)) NOT BETWEEN 1 AND 250 OR cardinality(labels) NOT BETWEEN 2 AND 8 OR EXISTS(SELECT 1 FROM unnest(labels) x WHERE length(trim(x)) NOT BETWEEN 1 AND 150) THEN RAISE EXCEPTION 'Invalid poll'; END IF; INSERT INTO public.polls(user_id,question) VALUES(auth.uid(),trim(question_text)) RETURNING id INTO pid; INSERT INTO public.poll_options(poll_id,label) SELECT pid,trim(x) FROM unnest(labels) x; RETURN pid; END; $$; REVOKE EXECUTE ON FUNCTION public.create_poll(text,text[]) FROM PUBLIC,anon; GRANT EXECUTE ON FUNCTION public.create_poll(text,text[]) TO authenticated;
CREATE FUNCTION public.manage_room(room_id uuid,member_id uuid,remove_member boolean DEFAULT false) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$ BEGIN IF NOT public.is_network_member() OR NOT EXISTS(SELECT 1 FROM public.conversations WHERE id=room_id AND owner_id=auth.uid() AND kind='room') THEN RAISE EXCEPTION 'Only the room owner can manage participants'; END IF; IF remove_member THEN IF member_id=auth.uid() THEN RAISE EXCEPTION 'The room owner cannot be removed'; END IF; DELETE FROM public.conversation_members WHERE conversation_id=room_id AND user_id=member_id; ELSE IF NOT EXISTS(SELECT 1 FROM public.profiles WHERE id=member_id) THEN RAISE EXCEPTION 'Unknown member'; END IF; INSERT INTO public.conversation_members(conversation_id,user_id) VALUES(room_id,member_id) ON CONFLICT DO NOTHING; END IF; END; $$; REVOKE EXECUTE ON FUNCTION public.manage_room(uuid,uuid,boolean) FROM PUBLIC,anon; GRANT EXECUTE ON FUNCTION public.manage_room(uuid,uuid,boolean) TO authenticated;
CREATE FUNCTION public.notify_poll_and_reaction() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$ BEGIN IF TG_TABLE_NAME='polls' THEN INSERT INTO public.notifications(user_id,body) SELECT id,'New poll: '||NEW.question FROM public.profiles WHERE id<>NEW.user_id AND preferences->>'notifications'<>'false'; ELSE INSERT INTO public.notifications(user_id,body) SELECT o.user_id,'Someone reacted to your post' FROM public.post_owners o JOIN public.profiles p ON p.id=o.user_id WHERE o.post_id=NEW.post_id AND o.user_id<>NEW.user_id AND p.preferences->>'notifications'<>'false'; END IF; RETURN NEW; END; $$; REVOKE EXECUTE ON FUNCTION public.notify_poll_and_reaction() FROM PUBLIC,anon,authenticated; CREATE TRIGGER poll_notification AFTER INSERT ON public.polls FOR EACH ROW EXECUTE FUNCTION public.notify_poll_and_reaction(); CREATE TRIGGER reaction_notification AFTER INSERT ON public.reactions FOR EACH ROW EXECUTE FUNCTION public.notify_poll_and_reaction();
ALTER PUBLICATION supabase_realtime ADD TABLE public.conversations,public.conversation_members;

-- >>> 0004_dump_daily_competition.sql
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

-- >>> 0005_dump_streak_rule_checks.sql
CREATE FUNCTION public.dump_streak_stats(photo_days date[], today date) RETURNS jsonb LANGUAGE sql IMMUTABLE SET search_path='' AS $$ WITH dates AS (SELECT DISTINCT unnest(photo_days) AS day), islands AS (SELECT day, day-(row_number() OVER (ORDER BY day))::int AS island FROM dates), runs AS (SELECT count(*)::int AS length,max(day) AS last_day FROM islands GROUP BY island) SELECT jsonb_build_object('best',coalesce((SELECT max(length) FROM runs),0),'current',coalesce((SELECT length FROM runs WHERE last_day BETWEEN today-1 AND today ORDER BY last_day DESC LIMIT 1),0),'total',(SELECT count(*) FROM dates)); $$;
REVOKE ALL ON FUNCTION public.dump_streak_stats(date[],date) FROM PUBLIC; GRANT EXECUTE ON FUNCTION public.dump_streak_stats(date[],date) TO authenticated;
CREATE OR REPLACE FUNCTION public.dump_ranking(month_start date) RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$ WITH scores AS (SELECT p.id,p.username,s.stats FROM public.profiles p CROSS JOIN LATERAL (SELECT public.dump_streak_stats(ARRAY(SELECT d.day FROM public.dumps d WHERE d.user_id=p.id AND d.day>=date_trunc('month',month_start)::date AND d.day<(date_trunc('month',month_start)+interval '1 month')::date),(now() AT TIME ZONE 'Europe/Madrid')::date) AS stats) s), ranked AS (SELECT id,username,(stats->>'best')::int AS best,(stats->>'current')::int AS current,(stats->>'total')::int AS total,dense_rank() OVER (ORDER BY (stats->>'best')::int DESC) AS rank FROM scores) SELECT CASE WHEN public.is_network_member() THEN coalesce(jsonb_agg(to_jsonb(ranked) ORDER BY rank,username),'[]'::jsonb) ELSE '[]'::jsonb END FROM ranked; $$;

-- >>> 0006_create_private_apuntes.sql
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

-- >>> 0007_reliable_direct_messages.sql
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

-- >>> 0008_spotify_accounts.sql
-- The content of this migration cannot be applied: table public.spotify_accounts and its policies already exist in the database.
-- CREATE TABLE public.spotify_accounts (
--   user_id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
--   spotify_user_id text NOT NULL,
--   display_name text,
--   avatar_url text,
--   country text,
--   refresh_token text NOT NULL,
--   created_at timestamptz NOT NULL DEFAULT now(),
--   updated_at timestamptz NOT NULL DEFAULT now()
-- );
-- 
-- ALTER TABLE public.spotify_accounts ENABLE ROW LEVEL SECURITY;
-- 
-- CREATE POLICY spotify_accounts_select_own ON public.spotify_accounts
--   FOR SELECT TO authenticated
--   USING ((select auth.uid()) = user_id);
-- 
-- CREATE POLICY spotify_accounts_insert_own ON public.spotify_accounts
--   FOR INSERT TO authenticated
--   WITH CHECK ((select auth.uid()) = user_id);
-- 
-- CREATE POLICY spotify_accounts_update_own ON public.spotify_accounts
--   FOR UPDATE TO authenticated
--   USING ((select auth.uid()) = user_id)
--   WITH CHECK ((select auth.uid()) = user_id);
-- 
-- CREATE POLICY spotify_accounts_delete_own ON public.spotify_accounts
--   FOR DELETE TO authenticated
--   USING ((select auth.uid()) = user_id);


-- >>> 0009_absences.sql
CREATE TABLE IF NOT EXISTS public.absences (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  member_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  reported_by uuid NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(id) ON DELETE CASCADE,
  subject text NOT NULL CHECK (subject IN ('Diseño','Procesos Preimpresión','Materiales','IPE','Optativa','Comercialización')),
  day date NOT NULL CHECK (day <= (now() AT TIME ZONE 'Europe/Madrid')::date),
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.absences ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS absences_read ON public.absences;
DROP POLICY IF EXISTS absences_add ON public.absences;
DROP POLICY IF EXISTS absences_moderate ON public.absences;
CREATE POLICY absences_read ON public.absences FOR SELECT TO authenticated
  USING ((select public.is_network_member()));
CREATE POLICY absences_add ON public.absences FOR INSERT TO authenticated
  WITH CHECK (
    (select public.is_network_member())
    AND reported_by = (select auth.uid())
    AND NOT (subject = 'IPE' AND EXISTS (
      SELECT 1 FROM public.profiles p WHERE p.id = member_id
        AND p.username IN ('aaron','andrea','angie','sami','isa','angeles','ricely')
    ))
  );
CREATE POLICY absences_moderate ON public.absences FOR DELETE TO authenticated
  USING ((select public.has_role((select auth.uid()), 'moderator')));
REVOKE ALL ON public.absences FROM anon, authenticated;
GRANT SELECT, DELETE ON public.absences TO authenticated;
GRANT INSERT (member_id, subject, day) ON public.absences TO authenticated;
GRANT ALL ON public.absences TO service_role;


-- >>> 0010_tardies_levels_and_spotify_plays.sql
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

-- >>> 0011_moods_and_dump_h.sql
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
CREATE POLICY moods_edit ON public.moods FOR UPDATE TO authenticated
  USING (user_id = (select auth.uid())) WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY moods_remove ON public.moods FOR DELETE TO authenticated
  USING (user_id = (select auth.uid()));
GRANT SELECT, INSERT, UPDATE, DELETE ON public.moods TO authenticated;
GRANT ALL ON public.moods TO service_role;
CREATE INDEX IF NOT EXISTS moods_day_idx ON public.moods (day);

-- H en los DUMPs (una por persona y foto)
CREATE TABLE IF NOT EXISTS public.dump_reactions (
  dump_id uuid NOT NULL REFERENCES public.dumps(id) ON DELETE CASCADE,
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (dump_id, user_id)
);
ALTER TABLE public.dump_reactions ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS dump_h_read ON public.dump_reactions;
DROP POLICY IF EXISTS dump_h_add ON public.dump_reactions;
DROP POLICY IF EXISTS dump_h_remove ON public.dump_reactions;
CREATE POLICY dump_h_read ON public.dump_reactions FOR SELECT TO authenticated
  USING ((select public.is_network_member()));
CREATE POLICY dump_h_add ON public.dump_reactions FOR INSERT TO authenticated
  WITH CHECK ((select public.is_network_member()) AND user_id = (select auth.uid()));
CREATE POLICY dump_h_remove ON public.dump_reactions FOR DELETE TO authenticated
  USING (user_id = (select auth.uid()));
GRANT SELECT, INSERT, DELETE ON public.dump_reactions TO authenticated;
GRANT ALL ON public.dump_reactions TO service_role;
CREATE INDEX IF NOT EXISTS dump_reactions_user_idx ON public.dump_reactions (user_id);


-- >>> 0012_snaps.sql
-- Instantáneas: fotos de cámara con filtros que caducan a las 12 horas
CREATE TABLE IF NOT EXISTS public.snaps (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(id) ON DELETE CASCADE,
  image_path text NOT NULL,
  filter text NOT NULL DEFAULT 'none' CHECK (char_length(filter) <= 30),
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL DEFAULT (now() + interval '12 hours')
);
CREATE OR REPLACE FUNCTION public.force_snap_fields() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
BEGIN
  NEW.user_id := auth.uid();
  NEW.created_at := now();
  NEW.expires_at := now() + interval '12 hours';
  IF NEW.image_path NOT LIKE 'wall/' || auth.uid()::text || '/snaps/%' THEN
    RAISE EXCEPTION 'Ruta de instantánea no válida';
  END IF;
  RETURN NEW;
END $$;
REVOKE EXECUTE ON FUNCTION public.force_snap_fields() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS snaps_force ON public.snaps;
CREATE TRIGGER snaps_force BEFORE INSERT ON public.snaps
  FOR EACH ROW EXECUTE FUNCTION public.force_snap_fields();
ALTER TABLE public.snaps ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS snaps_read ON public.snaps;
DROP POLICY IF EXISTS snaps_add ON public.snaps;
DROP POLICY IF EXISTS snaps_remove ON public.snaps;
-- Pasadas las 12 h ya nadie las ve, aunque la fila siga ahí un rato
CREATE POLICY snaps_read ON public.snaps FOR SELECT TO authenticated
  USING ((select public.is_network_member()) AND expires_at > now());
CREATE POLICY snaps_add ON public.snaps FOR INSERT TO authenticated
  WITH CHECK ((select public.is_network_member()) AND user_id = (select auth.uid()));
CREATE POLICY snaps_remove ON public.snaps FOR DELETE TO authenticated
  USING (user_id = (select auth.uid()));
GRANT SELECT, INSERT, DELETE ON public.snaps TO authenticated;
GRANT ALL ON public.snaps TO service_role;
CREATE INDEX IF NOT EXISTS snaps_user_idx ON public.snaps (user_id, expires_at);

CREATE TABLE IF NOT EXISTS public.snap_reactions (
  snap_id uuid NOT NULL REFERENCES public.snaps(id) ON DELETE CASCADE,
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (snap_id, user_id)
);
ALTER TABLE public.snap_reactions ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS snap_h_read ON public.snap_reactions;
DROP POLICY IF EXISTS snap_h_add ON public.snap_reactions;
DROP POLICY IF EXISTS snap_h_remove ON public.snap_reactions;
CREATE POLICY snap_h_read ON public.snap_reactions FOR SELECT TO authenticated
  USING ((select public.is_network_member()));
CREATE POLICY snap_h_add ON public.snap_reactions FOR INSERT TO authenticated
  WITH CHECK ((select public.is_network_member()) AND user_id = (select auth.uid()));
CREATE POLICY snap_h_remove ON public.snap_reactions FOR DELETE TO authenticated
  USING (user_id = (select auth.uid()));
GRANT SELECT, INSERT, DELETE ON public.snap_reactions TO authenticated;
GRANT ALL ON public.snap_reactions TO service_role;

-- Cada persona puede borrar sus propios ficheros de instantáneas (la app limpia los suyos caducados)
DROP POLICY IF EXISTS snaps_files_delete ON storage.objects;
CREATE POLICY snaps_files_delete ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'network-media'
    AND split_part(name, '/', 1) = 'wall'
    AND split_part(name, '/', 2) = (select auth.uid())::text
    AND split_part(name, '/', 3) = 'snaps');

-- Limpieza de filas caducadas (la puede llamar cualquier miembro; solo borra lo ya caducado)
CREATE OR REPLACE FUNCTION public.purge_expired_snaps() RETURNS void
LANGUAGE sql SECURITY DEFINER SET search_path TO '' AS $$
  DELETE FROM public.snaps WHERE expires_at <= now() - interval '1 hour';
$$;
REVOKE ALL ON FUNCTION public.purge_expired_snaps() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.purge_expired_snaps() TO authenticated;


-- >>> 0013_knocks.sql
-- Contador de "toc toc" por persona (tienda de rachas)
CREATE TABLE IF NOT EXISTS public.knocks (
  user_id uuid PRIMARY KEY DEFAULT auth.uid() REFERENCES public.profiles(id) ON DELETE CASCADE,
  total integer NOT NULL DEFAULT 0 CHECK (total >= 0),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.knocks ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS knocks_read ON public.knocks;
CREATE POLICY knocks_read ON public.knocks FOR SELECT TO authenticated
  USING ((select public.is_network_member()));
GRANT SELECT ON public.knocks TO authenticated;
GRANT ALL ON public.knocks TO service_role;

-- Solo se puede sumar a uno mismo y de 50 en 50 como máximo
CREATE OR REPLACE FUNCTION public.add_knocks(n integer) RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
DECLARE result integer;
BEGIN
  IF NOT public.is_network_member() THEN
    RAISE EXCEPTION 'No autorizado';
  END IF;
  INSERT INTO public.knocks (user_id, total)
  VALUES (auth.uid(), least(greatest(n, 0), 50))
  ON CONFLICT (user_id) DO UPDATE
    SET total = public.knocks.total + least(greatest(n, 0), 50), updated_at = now()
  RETURNING total INTO result;
  RETURN result;
END $$;
REVOKE ALL ON FUNCTION public.add_knocks(integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.add_knocks(integer) TO authenticated;


-- >>> 0014_tienda_rachas.sql
-- Tienda de rachas: banner de perfil, quitar ausencia y posts anónimos.
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS banner_path text;
GRANT UPDATE (banner_path) ON public.profiles TO authenticated;

CREATE TABLE IF NOT EXISTS public.store_uses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(id) ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN ('anon','absence')),
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.store_uses ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS store_uses_read ON public.store_uses;
CREATE POLICY store_uses_read ON public.store_uses FOR SELECT TO authenticated
  USING (user_id = (select auth.uid()));
REVOKE ALL ON public.store_uses FROM anon, authenticated;
GRANT SELECT ON public.store_uses TO authenticated;
GRANT ALL ON public.store_uses TO service_role;

-- Racha actual de DUMP del usuario (hoy o ayer cuentan como activa).
CREATE OR REPLACE FUNCTION public.my_streak() RETURNS integer
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  WITH d AS (SELECT DISTINCT day::date AS day FROM public.dumps WHERE user_id = auth.uid()),
  r AS (SELECT day, day - (row_number() OVER (ORDER BY day))::int AS g FROM d),
  m AS (SELECT max(day) AS m FROM d)
  SELECT COALESCE((
    SELECT count(*)::int FROM r
    WHERE g = (SELECT g FROM r WHERE day = (SELECT m FROM m))
      AND (SELECT m FROM m) >= (now() AT TIME ZONE 'Europe/Madrid')::date - 1
  ), 0);
$$;
REVOKE ALL ON FUNCTION public.my_streak() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.my_streak() TO authenticated;

-- Banner: solo con 10+ días de racha.
CREATE OR REPLACE FUNCTION public.check_banner_streak() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF NEW.banner_path IS NOT NULL AND NEW.banner_path IS DISTINCT FROM OLD.banner_path
     AND public.my_streak() < 10 THEN
    RAISE EXCEPTION 'El banner se desbloquea con 10 días de racha';
  END IF;
  RETURN NEW;
END; $$;
DROP TRIGGER IF EXISTS profile_banner_streak ON public.profiles;
CREATE TRIGGER profile_banner_streak BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.check_banner_streak();

-- Un post anónimo normal solo se permite desde la función de la tienda.
CREATE OR REPLACE FUNCTION public.protect_post_author() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF auth.uid() IS NULL OR NOT EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid()) THEN
    RAISE EXCEPTION 'Private network only';
  END IF;
  IF NEW.anonymous AND NEW.category <> 'CONFESSIONS'
     AND COALESCE(current_setting('app.anon_ok', true), '') <> '1' THEN
    RAISE EXCEPTION 'Only confessions may be anonymous';
  END IF;
  IF NEW.anonymous AND NEW.image_path IS NOT NULL THEN
    RAISE EXCEPTION 'Anonymous posts must be text only to protect your identity';
  END IF;
  NEW.author_id = CASE WHEN NEW.anonymous THEN NULL ELSE auth.uid() END;
  RETURN NEW;
END; $$;

-- 3 posts anónimos al mes, con 5+ días de racha.
CREATE OR REPLACE FUNCTION public.store_post_anonymous(p_body text) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_id uuid; v_month timestamptz;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Inicia sesión'; END IF;
  IF public.my_streak() < 5 THEN RAISE EXCEPTION 'Necesitas 5 días de racha'; END IF;
  IF length(trim(coalesce(p_body,''))) NOT BETWEEN 1 AND 5000 THEN RAISE EXCEPTION 'Escribe algo (máx. 5000 caracteres)'; END IF;
  v_month := date_trunc('month', now() AT TIME ZONE 'Europe/Madrid') AT TIME ZONE 'Europe/Madrid';
  IF (SELECT count(*) FROM public.store_uses WHERE user_id = auth.uid() AND kind = 'anon' AND created_at >= v_month) >= 3 THEN
    RAISE EXCEPTION 'Ya usaste tus 3 posts anónimos de este mes';
  END IF;
  PERFORM set_config('app.anon_ok', '1', true);
  INSERT INTO public.posts(body, category, anonymous) VALUES (trim(p_body), 'GENERAL', true) RETURNING id INTO v_id;
  PERFORM set_config('app.anon_ok', '', true);
  INSERT INTO public.store_uses(user_id, kind) VALUES (auth.uid(), 'anon');
  RETURN v_id;
END; $$;
REVOKE ALL ON FUNCTION public.store_post_anonymous(text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.store_post_anonymous(text) TO authenticated;

-- Quitar 1 ausencia propia por semana, con 8+ días de racha.
CREATE OR REPLACE FUNCTION public.store_remove_absence(p_id uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_week timestamptz;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Inicia sesión'; END IF;
  IF public.my_streak() < 8 THEN RAISE EXCEPTION 'Necesitas 8 días de racha'; END IF;
  v_week := date_trunc('week', now() AT TIME ZONE 'Europe/Madrid') AT TIME ZONE 'Europe/Madrid';
  IF EXISTS (SELECT 1 FROM public.store_uses WHERE user_id = auth.uid() AND kind = 'absence' AND created_at >= v_week) THEN
    RAISE EXCEPTION 'Ya quitaste una ausencia esta semana';
  END IF;
  DELETE FROM public.absences WHERE id = p_id AND member_id = auth.uid();
  IF NOT FOUND THEN RAISE EXCEPTION 'Esa ausencia no es tuya'; END IF;
  INSERT INTO public.store_uses(user_id, kind) VALUES (auth.uid(), 'absence');
END; $$;
REVOKE ALL ON FUNCTION public.store_remove_absence(uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.store_remove_absence(uuid) TO authenticated;


-- >>> 0015_store_unlocks.sql
-- Desbloqueo manual de funciones de la tienda de rachas.
CREATE TABLE IF NOT EXISTS public.store_unlocks (
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(id) ON DELETE CASCADE,
  item text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, item)
);
ALTER TABLE public.store_unlocks ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS store_unlocks_read ON public.store_unlocks;
CREATE POLICY store_unlocks_read ON public.store_unlocks FOR SELECT TO authenticated
  USING (user_id = (select auth.uid()));
REVOKE ALL ON public.store_unlocks FROM anon, authenticated;
GRANT SELECT ON public.store_unlocks TO authenticated;
GRANT ALL ON public.store_unlocks TO service_role;

CREATE OR REPLACE FUNCTION public.has_unlock(p_item text) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT EXISTS (SELECT 1 FROM public.store_unlocks WHERE user_id = auth.uid() AND item = p_item);
$$;
REVOKE ALL ON FUNCTION public.has_unlock(text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.has_unlock(text) TO authenticated;

CREATE OR REPLACE FUNCTION public.store_unlock(p_item text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_days integer;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Inicia sesión'; END IF;
  IF now() < timestamptz '2026-12-18 23:00:00+01' THEN RAISE EXCEPTION 'La tienda aún no ha abierto'; END IF;
  v_days := CASE p_item
    WHEN 'anon' THEN 5 WHEN 'absence' THEN 8 WHEN 'banner' THEN 10 WHEN 'audio' THEN 12
    WHEN 'video' THEN 15 WHEN 'fanfic' THEN 18 WHEN 'snaps' THEN 20 WHEN 'emoji' THEN 25
    WHEN 'live' THEN 28 WHEN 'hat' THEN 30 ELSE NULL END;
  IF v_days IS NULL THEN RAISE EXCEPTION 'Función desconocida'; END IF;
  IF public.my_streak() < v_days THEN RAISE EXCEPTION 'Necesitas % días de racha', v_days; END IF;
  INSERT INTO public.store_unlocks(user_id, item) VALUES (auth.uid(), p_item) ON CONFLICT DO NOTHING;
END; $$;
REVOKE ALL ON FUNCTION public.store_unlock(text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.store_unlock(text) TO authenticated;

CREATE OR REPLACE FUNCTION public.check_banner_streak() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF NEW.banner_path IS NOT NULL AND NEW.banner_path IS DISTINCT FROM OLD.banner_path
     AND NOT public.has_unlock('banner') THEN
    RAISE EXCEPTION 'Desbloquea el banner en la tienda de rachas';
  END IF;
  RETURN NEW;
END; $$;

CREATE OR REPLACE FUNCTION public.store_post_anonymous(p_body text) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_id uuid; v_month timestamptz;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Inicia sesión'; END IF;
  IF NOT public.has_unlock('anon') THEN RAISE EXCEPTION 'Desbloquea los posts anónimos en la tienda'; END IF;
  IF length(trim(coalesce(p_body,''))) NOT BETWEEN 1 AND 5000 THEN RAISE EXCEPTION 'Escribe algo (máx. 5000 caracteres)'; END IF;
  v_month := date_trunc('month', now() AT TIME ZONE 'Europe/Madrid') AT TIME ZONE 'Europe/Madrid';
  IF (SELECT count(*) FROM public.store_uses WHERE user_id = auth.uid() AND kind = 'anon' AND created_at >= v_month) >= 3 THEN
    RAISE EXCEPTION 'Ya usaste tus 3 posts anónimos de este mes';
  END IF;
  PERFORM set_config('app.anon_ok', '1', true);
  INSERT INTO public.posts(body, category, anonymous) VALUES (trim(p_body), 'GENERAL', true) RETURNING id INTO v_id;
  PERFORM set_config('app.anon_ok', '', true);
  INSERT INTO public.store_uses(user_id, kind) VALUES (auth.uid(), 'anon');
  RETURN v_id;
END; $$;

CREATE OR REPLACE FUNCTION public.store_remove_absence(p_id uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_week timestamptz;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Inicia sesión'; END IF;
  IF NOT public.has_unlock('absence') THEN RAISE EXCEPTION 'Desbloquea esta función en la tienda'; END IF;
  v_week := date_trunc('week', now() AT TIME ZONE 'Europe/Madrid') AT TIME ZONE 'Europe/Madrid';
  IF EXISTS (SELECT 1 FROM public.store_uses WHERE user_id = auth.uid() AND kind = 'absence' AND created_at >= v_week) THEN
    RAISE EXCEPTION 'Ya quitaste una ausencia esta semana';
  END IF;
  DELETE FROM public.absences WHERE id = p_id AND member_id = auth.uid();
  IF NOT FOUND THEN RAISE EXCEPTION 'Esa ausencia no es tuya'; END IF;
  INSERT INTO public.store_uses(user_id, kind) VALUES (auth.uid(), 'absence');
END; $$;


-- >>> 0016_alerts.sql
-- Llamada general: alguien avisa a todo el círculo.
CREATE TABLE IF NOT EXISTS public.alerts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(id) ON DELETE CASCADE,
  note text CHECK (note IS NULL OR length(note) <= 80),
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.alerts ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS alerts_read ON public.alerts;
CREATE POLICY alerts_read ON public.alerts FOR SELECT TO authenticated
  USING ((select public.is_network_member()));
REVOKE ALL ON public.alerts FROM anon, authenticated;
GRANT SELECT ON public.alerts TO authenticated;
GRANT ALL ON public.alerts TO service_role;
ALTER PUBLICATION supabase_realtime ADD TABLE public.alerts;

CREATE OR REPLACE FUNCTION public.send_alert(p_note text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF NOT public.is_network_member() THEN RAISE EXCEPTION 'No autorizado'; END IF;
  IF EXISTS (SELECT 1 FROM public.alerts WHERE user_id = auth.uid() AND created_at > now() - interval '30 minutes') THEN
    RAISE EXCEPTION 'Espera un poco: solo puedes llamar a todos cada 30 minutos';
  END IF;
  INSERT INTO public.alerts(note) VALUES (nullif(left(trim(coalesce(p_note,'')), 80), ''));
END; $$;
REVOKE ALL ON FUNCTION public.send_alert(text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.send_alert(text) TO authenticated;


-- >>> 0016_mascota_drop_views.sql
-- Quién vio la caída en directo
CREATE TABLE IF NOT EXISTS public.drop_views (
  day date NOT NULL,
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (day, user_id)
);
ALTER TABLE public.drop_views ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS drop_views_read ON public.drop_views;
CREATE POLICY drop_views_read ON public.drop_views FOR SELECT TO authenticated
  USING ((select public.is_network_member()));
DROP POLICY IF EXISTS drop_views_insert ON public.drop_views;
CREATE POLICY drop_views_insert ON public.drop_views FOR INSERT TO authenticated
  WITH CHECK (user_id = (select auth.uid()) AND (select public.is_network_member()));
REVOKE ALL ON public.drop_views FROM anon, authenticated;
GRANT SELECT, INSERT ON public.drop_views TO authenticated;
GRANT ALL ON public.drop_views TO service_role;

-- Elecciones de mascota del círculo (cierran el 22-dic-2026 a las 23:59)
CREATE TABLE IF NOT EXISTS public.mascot_names (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL CHECK (char_length(btrim(name)) BETWEEN 2 AND 24),
  proposed_by uuid NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS mascot_names_unique ON public.mascot_names (lower(btrim(name)));
CREATE TABLE IF NOT EXISTS public.mascot_taps (
  name_id uuid NOT NULL REFERENCES public.mascot_names(id) ON DELETE CASCADE,
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(id) ON DELETE CASCADE,
  total integer NOT NULL DEFAULT 0 CHECK (total >= 0),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (name_id, user_id)
);
ALTER TABLE public.mascot_names ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mascot_taps ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS mascot_names_read ON public.mascot_names;
CREATE POLICY mascot_names_read ON public.mascot_names FOR SELECT TO authenticated
  USING ((select public.is_network_member()));
DROP POLICY IF EXISTS mascot_taps_read ON public.mascot_taps;
CREATE POLICY mascot_taps_read ON public.mascot_taps FOR SELECT TO authenticated
  USING ((select public.is_network_member()) AND (
    user_id = (select auth.uid())
    OR now() < timestamptz '2026-12-22 00:00:00+01'
    OR now() >= timestamptz '2026-12-23 00:00:00+01'));
REVOKE ALL ON public.mascot_names, public.mascot_taps FROM anon, authenticated;
GRANT SELECT ON public.mascot_names, public.mascot_taps TO authenticated;
GRANT ALL ON public.mascot_names, public.mascot_taps TO service_role;

CREATE OR REPLACE FUNCTION public.propose_mascot(p_name text) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_id uuid;
BEGIN
  IF NOT public.is_network_member() THEN RAISE EXCEPTION 'No autorizado'; END IF;
  IF now() >= timestamptz '2026-12-23 00:00:00+01' THEN RAISE EXCEPTION 'Las elecciones ya cerraron'; END IF;
  IF (SELECT count(*) FROM public.mascot_names WHERE proposed_by = auth.uid()) >= 3 THEN
    RAISE EXCEPTION 'Ya propusiste tus 3 nombres';
  END IF;
  INSERT INTO public.mascot_names(name) VALUES (btrim(p_name)) RETURNING id INTO v_id;
  RETURN v_id;
EXCEPTION WHEN unique_violation THEN
  RAISE EXCEPTION 'Ese nombre ya está propuesto';
END; $$;
REVOKE ALL ON FUNCTION public.propose_mascot(text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.propose_mascot(text) TO authenticated;

CREATE OR REPLACE FUNCTION public.tap_mascot(p_name_id uuid, n integer) RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE result integer;
BEGIN
  IF NOT public.is_network_member() THEN RAISE EXCEPTION 'No autorizado'; END IF;
  IF now() >= timestamptz '2026-12-23 00:00:00+01' THEN RAISE EXCEPTION 'Las elecciones ya cerraron'; END IF;
  INSERT INTO public.mascot_taps(name_id, user_id, total)
  VALUES (p_name_id, auth.uid(), least(greatest(n, 0), 50))
  ON CONFLICT (name_id, user_id) DO UPDATE
    SET total = public.mascot_taps.total + least(greatest(n, 0), 50), updated_at = now()
  RETURNING total INTO result;
  RETURN result;
END; $$;
REVOKE ALL ON FUNCTION public.tap_mascot(uuid, integer) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.tap_mascot(uuid, integer) TO authenticated;


-- >>> 0016_rings.sql
-- Llamada a todos: "¡METEROS A HELVETICA YA!"
CREATE TABLE IF NOT EXISTS public.rings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.rings ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS rings_read ON public.rings;
CREATE POLICY rings_read ON public.rings FOR SELECT TO authenticated
  USING ((select public.is_network_member()));
REVOKE ALL ON public.rings FROM anon, authenticated;
GRANT SELECT ON public.rings TO authenticated;
GRANT ALL ON public.rings TO service_role;

CREATE OR REPLACE FUNCTION public.ring_circle() RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_name text;
BEGIN
  IF NOT public.is_network_member() THEN RAISE EXCEPTION 'No autorizado'; END IF;
  IF EXISTS (SELECT 1 FROM public.rings WHERE created_at > now() - interval '3 minutes') THEN
    RAISE EXCEPTION 'Alguien acaba de llamar. Espera unos minutos';
  END IF;
  IF EXISTS (SELECT 1 FROM public.rings WHERE user_id = auth.uid() AND created_at > now() - interval '30 minutes') THEN
    RAISE EXCEPTION 'Ya has llamado hace poco. Espera 30 minutos';
  END IF;
  SELECT COALESCE(NULLIF(display_name, ''), username) INTO v_name FROM public.profiles WHERE id = auth.uid();
  INSERT INTO public.rings(user_id) VALUES (auth.uid());
  INSERT INTO public.notifications(user_id, body)
    SELECT id, v_name || ': ¡METEROS A HELVETICA YA!' FROM public.profiles WHERE id <> auth.uid();
END; $$;
REVOKE ALL ON FUNCTION public.ring_circle() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.ring_circle() TO authenticated;


-- >>> 0017_susurros.sql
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


-- >>> 0018_pet.sql
-- Mascota viva del círculo: energía que baja con las horas y se recupera entre todos.
CREATE TABLE IF NOT EXISTS public.pet (
  id integer PRIMARY KEY CHECK (id = 1),
  energy numeric NOT NULL DEFAULT 60,
  updated_at timestamptz NOT NULL DEFAULT now(),
  alive_since timestamptz NOT NULL DEFAULT now(),
  best_hours numeric NOT NULL DEFAULT 0
);
INSERT INTO public.pet (id) VALUES (1) ON CONFLICT (id) DO NOTHING;
CREATE TABLE IF NOT EXISTS public.pet_care (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(id) ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN ('feed','play','warm')),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS pet_care_user_idx ON public.pet_care (user_id, kind, created_at DESC);
ALTER TABLE public.pet ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pet_care ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS pet_read ON public.pet;
CREATE POLICY pet_read ON public.pet FOR SELECT TO authenticated USING ((select public.is_network_member()));
DROP POLICY IF EXISTS pet_care_read ON public.pet_care;
CREATE POLICY pet_care_read ON public.pet_care FOR SELECT TO authenticated USING ((select public.is_network_member()));
REVOKE ALL ON public.pet, public.pet_care FROM anon, authenticated;
GRANT SELECT ON public.pet, public.pet_care TO authenticated;
GRANT ALL ON public.pet, public.pet_care TO service_role;

CREATE OR REPLACE FUNCTION public.care_pet(p_kind text) RETURNS numeric
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE p public.pet%ROWTYPE; e numeric; gain numeric; wait interval; fainted_at timestamptz;
BEGIN
  IF NOT public.is_network_member() THEN RAISE EXCEPTION 'No autorizado'; END IF;
  IF p_kind NOT IN ('feed','play','warm') THEN RAISE EXCEPTION 'Acción desconocida'; END IF;
  SELECT * INTO p FROM public.pet WHERE id = 1 FOR UPDATE;
  gain := CASE p_kind WHEN 'feed' THEN 20 WHEN 'warm' THEN 10 ELSE 6 END;
  wait := CASE p_kind WHEN 'feed' THEN interval '6 hours' WHEN 'warm' THEN interval '3 hours' ELSE interval '1 hour' END;
  IF EXISTS (SELECT 1 FROM public.pet_care WHERE user_id = auth.uid() AND kind = p_kind AND created_at > now() - wait) THEN
    RAISE EXCEPTION 'Aún no puedes repetir eso, espera un rato';
  END IF;
  e := p.energy - extract(epoch FROM now() - p.updated_at) / 3600 * 100 / 36;
  IF e <= 0 THEN
    fainted_at := p.updated_at + (p.energy * 36 / 100) * interval '1 hour';
    UPDATE public.pet SET best_hours = greatest(best_hours, extract(epoch FROM fainted_at - alive_since) / 3600),
      alive_since = now() WHERE id = 1;
    e := 0;
  END IF;
  e := least(100, e + gain);
  UPDATE public.pet SET energy = e, updated_at = now() WHERE id = 1;
  INSERT INTO public.pet_care(kind) VALUES (p_kind);
  RETURN e;
END; $$;
REVOKE ALL ON FUNCTION public.care_pet(text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.care_pet(text) TO authenticated;


-- >>> 0019_pet_gameplay.sql
-- H. PET: necesidades independientes, progresión y nuevas acciones.
ALTER TABLE public.pet
  ADD COLUMN IF NOT EXISTS hunger numeric NOT NULL DEFAULT 80,
  ADD COLUMN IF NOT EXISTS happiness numeric NOT NULL DEFAULT 75,
  ADD COLUMN IF NOT EXISTS cleanliness numeric NOT NULL DEFAULT 90,
  ADD COLUMN IF NOT EXISTS health numeric NOT NULL DEFAULT 100,
  ADD COLUMN IF NOT EXISTS xp integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS level integer NOT NULL DEFAULT 1;

ALTER TABLE public.pet_care DROP CONSTRAINT IF EXISTS pet_care_kind_check;
ALTER TABLE public.pet_care ADD CONSTRAINT pet_care_kind_check
  CHECK (kind IN ('feed','play','warm','wash','train','rest','medicine'));

CREATE OR REPLACE FUNCTION public.care_pet(p_kind text) RETURNS numeric
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  p public.pet%ROWTYPE;
  v_elapsed numeric;
  v_energy numeric;
  v_hunger numeric;
  v_happiness numeric;
  v_cleanliness numeric;
  v_health numeric;
  v_xp integer;
  v_level integer;
  v_gain numeric;
  v_wait interval;
  v_xp_gain integer;
  v_fainted_at timestamptz;
BEGIN
  IF NOT public.is_network_member() THEN RAISE EXCEPTION 'No autorizado'; END IF;
  IF p_kind NOT IN ('feed','play','warm','wash','train','rest','medicine') THEN
    RAISE EXCEPTION 'Acción desconocida';
  END IF;

  SELECT * INTO p FROM public.pet WHERE id = 1 FOR UPDATE;
  v_elapsed := greatest(0, extract(epoch FROM now() - p.updated_at) / 3600);
  v_energy := greatest(0, p.energy - v_elapsed * 100 / 36);
  v_hunger := greatest(0, p.hunger - v_elapsed * 2);
  v_happiness := greatest(0, p.happiness - v_elapsed * 1.25);
  v_cleanliness := greatest(0, p.cleanliness - v_elapsed * 1.1);
  v_health := CASE
    WHEN least(v_hunger, v_happiness, v_cleanliness) < 20
      THEN greatest(0, p.health - v_elapsed * 1.5)
    WHEN least(v_hunger, v_happiness, v_cleanliness) > 65
      THEN least(100, p.health + v_elapsed * 0.35)
    ELSE p.health
  END;

  v_wait := CASE p_kind
    WHEN 'feed' THEN interval '4 hours'
    WHEN 'play' THEN interval '2 hours'
    WHEN 'warm' THEN interval '3 hours'
    WHEN 'wash' THEN interval '3 hours'
    WHEN 'train' THEN interval '8 hours'
    WHEN 'rest' THEN interval '4 hours'
    ELSE interval '12 hours'
  END;
  IF EXISTS (
    SELECT 1 FROM public.pet_care
    WHERE user_id = auth.uid() AND kind = p_kind AND created_at > now() - v_wait
  ) THEN
    RAISE EXCEPTION 'Esta acción aún está en recuperación';
  END IF;

  IF p_kind = 'feed' THEN
    v_hunger := least(100, v_hunger + 34);
    v_happiness := least(100, v_happiness + 3);
    v_energy := least(100, v_energy + 4);
    v_xp_gain := 5;
  ELSIF p_kind = 'play' THEN
    v_happiness := least(100, v_happiness + 24);
    v_hunger := greatest(0, v_hunger - 8);
    v_energy := greatest(0, v_energy - 10);
    v_xp_gain := 8;
  ELSIF p_kind = 'warm' THEN
    v_happiness := least(100, v_happiness + 12);
    v_health := least(100, v_health + 4);
    v_xp_gain := 5;
  ELSIF p_kind = 'wash' THEN
    v_cleanliness := least(100, v_cleanliness + 38);
    v_happiness := least(100, v_happiness + 2);
    v_xp_gain := 6;
  ELSIF p_kind = 'train' THEN
    v_xp_gain := 18;
    v_happiness := least(100, v_happiness + 7);
    v_energy := greatest(0, v_energy - 14);
    v_hunger := greatest(0, v_hunger - 7);
  ELSIF p_kind = 'rest' THEN
    v_energy := least(100, v_energy + 28);
    v_happiness := least(100, v_happiness + 3);
    v_hunger := greatest(0, v_hunger - 3);
    v_xp_gain := 4;
  ELSE
    IF v_health > 92 THEN RAISE EXCEPTION 'No necesita medicina ahora'; END IF;
    v_health := least(100, v_health + 28);
    v_energy := least(100, v_energy + 5);
    v_xp_gain := 3;
  END IF;

  IF v_energy <= 0 THEN
    v_fainted_at := p.updated_at + (p.energy * 36 / 100) * interval '1 hour';
    UPDATE public.pet SET
      best_hours = greatest(best_hours, extract(epoch FROM v_fainted_at - alive_since) / 3600),
      alive_since = now()
    WHERE id = 1;
    v_energy := 0;
  END IF;

  v_xp := p.xp + v_xp_gain;
  v_level := 1 + (v_xp / 100);
  UPDATE public.pet SET
    energy = v_energy,
    hunger = v_hunger,
    happiness = v_happiness,
    cleanliness = v_cleanliness,
    health = v_health,
    xp = v_xp,
    level = v_level,
    updated_at = now()
  WHERE id = 1;

  INSERT INTO public.pet_care(kind) VALUES (p_kind);
  RETURN v_energy;
END;
$$;
REVOKE ALL ON FUNCTION public.care_pet(text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.care_pet(text) TO authenticated;


-- >>> 0020_pet_daily_rewards.sql
-- H. PET: economía compartida y misión diaria individual.
ALTER TABLE public.pet ADD COLUMN IF NOT EXISTS coins integer NOT NULL DEFAULT 0;

CREATE TABLE IF NOT EXISTS public.pet_daily_claims (
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(id) ON DELETE CASCADE,
  day date NOT NULL,
  claimed_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, day)
);
ALTER TABLE public.pet_daily_claims ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS pet_daily_claims_read ON public.pet_daily_claims;
CREATE POLICY pet_daily_claims_read ON public.pet_daily_claims
  FOR SELECT TO authenticated USING (user_id = (select auth.uid()));
REVOKE ALL ON public.pet_daily_claims FROM anon, authenticated;
GRANT SELECT ON public.pet_daily_claims TO authenticated;
GRANT ALL ON public.pet_daily_claims TO service_role;

CREATE OR REPLACE FUNCTION public.reward_pet_care() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_coins integer;
BEGIN
  v_coins := CASE NEW.kind
    WHEN 'feed' THEN 5 WHEN 'play' THEN 4 WHEN 'wash' THEN 4
    WHEN 'train' THEN 8 WHEN 'rest' THEN 3 WHEN 'medicine' THEN 2
    ELSE 3
  END;
  UPDATE public.pet SET coins = coins + v_coins WHERE id = 1;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS pet_care_reward ON public.pet_care;
CREATE TRIGGER pet_care_reward AFTER INSERT ON public.pet_care
  FOR EACH ROW EXECUTE FUNCTION public.reward_pet_care();

CREATE OR REPLACE FUNCTION public.claim_pet_daily() RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  v_day date := (now() AT TIME ZONE 'Europe/Madrid')::date;
  v_start timestamptz;
  v_end timestamptz;
  v_kinds integer;
  v_xp integer;
BEGIN
  IF NOT public.is_network_member() THEN RAISE EXCEPTION 'No autorizado'; END IF;
  v_start := v_day::timestamp AT TIME ZONE 'Europe/Madrid';
  v_end := (v_day + 1)::timestamp AT TIME ZONE 'Europe/Madrid';
  SELECT count(DISTINCT kind)::integer INTO v_kinds
  FROM public.pet_care
  WHERE user_id = auth.uid() AND created_at >= v_start AND created_at < v_end;
  IF v_kinds < 3 THEN RAISE EXCEPTION 'Completa 3 tipos distintos de cuidado hoy'; END IF;
  INSERT INTO public.pet_daily_claims(user_id, day)
  VALUES (auth.uid(), v_day)
  ON CONFLICT DO NOTHING;
  IF NOT FOUND THEN RAISE EXCEPTION 'Ya has cobrado la misión de hoy'; END IF;
  UPDATE public.pet
  SET coins = coins + 25,
      xp = xp + 25,
      level = 1 + ((xp + 25) / 100)
  WHERE id = 1
  RETURNING xp INTO v_xp;
  RETURN v_xp;
END;
$$;
REVOKE ALL ON FUNCTION public.claim_pet_daily() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.claim_pet_daily() TO authenticated;


-- >>> 0021_pet_drink_posters.sql
-- Emborrachar a la mascota y pósters para su pared (no toca care_pet).
CREATE TABLE IF NOT EXISTS public.pet_drinks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS pet_drinks_idx ON public.pet_drinks (created_at DESC);
ALTER TABLE public.pet_drinks ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS pet_drinks_read ON public.pet_drinks;
CREATE POLICY pet_drinks_read ON public.pet_drinks FOR SELECT TO authenticated USING ((select public.is_network_member()));
CREATE OR REPLACE FUNCTION public.drink_pet() RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF NOT public.is_network_member() THEN RAISE EXCEPTION 'No autorizado'; END IF;
  IF EXISTS (SELECT 1 FROM public.pet_drinks WHERE user_id = auth.uid() AND created_at > now() - interval '30 minutes') THEN
    RAISE EXCEPTION 'Aún no puedes darle otra copa, espera un rato';
  END IF;
  IF (SELECT count(*) FROM public.pet_drinks WHERE created_at > now() - interval '3 hours') >= 6 THEN
    RAISE EXCEPTION 'Ya va demasiado borracha, déjala dormir';
  END IF;
  INSERT INTO public.pet_drinks(user_id) VALUES (auth.uid());
END; $$;
REVOKE ALL ON public.pet_drinks FROM anon, authenticated;
GRANT SELECT ON public.pet_drinks TO authenticated;
GRANT ALL ON public.pet_drinks TO service_role;
REVOKE ALL ON FUNCTION public.drink_pet() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.drink_pet() TO authenticated;

CREATE TABLE IF NOT EXISTS public.pet_posters (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(id) ON DELETE CASCADE,
  image_path text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.pet_posters ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS pet_posters_read ON public.pet_posters;
CREATE POLICY pet_posters_read ON public.pet_posters FOR SELECT TO authenticated USING ((select public.is_network_member()));
DROP POLICY IF EXISTS pet_posters_add ON public.pet_posters;
CREATE POLICY pet_posters_add ON public.pet_posters FOR INSERT TO authenticated WITH CHECK ((select public.is_network_member()) AND user_id = (select auth.uid()) AND split_part(image_path, '/', 2) = (select auth.uid())::text);
DROP POLICY IF EXISTS pet_posters_del ON public.pet_posters;
CREATE POLICY pet_posters_del ON public.pet_posters FOR DELETE TO authenticated USING (user_id = (select auth.uid()));
REVOKE ALL ON public.pet_posters FROM anon, authenticated;
GRANT SELECT, INSERT, DELETE ON public.pet_posters TO authenticated;
GRANT ALL ON public.pet_posters TO service_role;


-- >>> 0022_wall_audio.sql
-- Notas de voz en el muro: solo quien haya desbloqueado "audio" en la tienda.
ALTER TABLE public.posts ADD COLUMN IF NOT EXISTS audio_path text;
CREATE OR REPLACE FUNCTION public.posts_audio_guard() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF NEW.audio_path IS NOT NULL THEN
    IF NOT public.has_unlock('audio') THEN RAISE EXCEPTION 'Desbloquea las notas de voz en la tienda'; END IF;
    IF NEW.audio_path NOT LIKE 'wall/' || auth.uid()::text || '/audio/%' THEN RAISE EXCEPTION 'Audio no válido'; END IF;
  END IF;
  RETURN NEW;
END; $$;
DROP TRIGGER IF EXISTS posts_audio_guard_trg ON public.posts;
CREATE TRIGGER posts_audio_guard_trg BEFORE INSERT ON public.posts FOR EACH ROW EXECUTE FUNCTION public.posts_audio_guard();


-- >>> 0023_voice_note_storage.sql
-- Permitir los formatos de audio generados por MediaRecorder en el bucket privado.
-- Si el bucket ya acepta cualquier MIME (allowed_mime_types IS NULL), se mantiene esa configuración.
UPDATE storage.buckets
SET allowed_mime_types = CASE
  WHEN allowed_mime_types IS NULL THEN NULL
  ELSE ARRAY(
    SELECT DISTINCT mime
    FROM unnest(allowed_mime_types || ARRAY[
      'audio/webm',
      'audio/mp4',
      'audio/m4a',
      'audio/aac',
      'audio/ogg',
      'audio/mpeg',
      'audio/wav',
      'audio/x-m4a'
    ]) AS mime
  )
END
WHERE id = 'network-media';

