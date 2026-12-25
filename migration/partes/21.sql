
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
