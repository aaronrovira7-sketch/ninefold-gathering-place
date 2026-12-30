-- Posts especiales (propósitos 2027): no se pueden borrar. Re-ejecutable.
ALTER TABLE public.posts ADD COLUMN IF NOT EXISTS special text;
GRANT SELECT ON public.posts TO authenticated;

-- Marca los propósitos ya publicados
UPDATE public.posts SET special = 'resolution_2027'
WHERE special IS NULL AND body LIKE '% tiene su propósito de 2027, y es: %';

-- Ni borrado real ni borrado "suave" (deleted=true) para posts especiales
CREATE OR REPLACE FUNCTION public.protect_special_posts() RETURNS trigger
LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    IF OLD.special IS NOT NULL AND pg_trigger_depth() = 1 THEN
      RAISE EXCEPTION 'Este post especial no se puede borrar';
    END IF;
    RETURN OLD;
  END IF;
  IF OLD.special IS NOT NULL AND (NEW.deleted IS TRUE OR NEW.special IS DISTINCT FROM OLD.special) THEN
    RAISE EXCEPTION 'Este post especial no se puede borrar';
  END IF;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS protect_special_posts_upd ON public.posts;
CREATE TRIGGER protect_special_posts_upd BEFORE UPDATE ON public.posts
  FOR EACH ROW EXECUTE FUNCTION public.protect_special_posts();
DROP TRIGGER IF EXISTS protect_special_posts_del ON public.posts;
CREATE TRIGGER protect_special_posts_del BEFORE DELETE ON public.posts
  FOR EACH ROW EXECUTE FUNCTION public.protect_special_posts();

-- Solo se puede crear con la marca el propio flujo del propósito: el texto debe coincidir
CREATE OR REPLACE FUNCTION public.guard_special_insert() RETURNS trigger
LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  IF NEW.special IS NOT NULL AND (NEW.special <> 'resolution_2027'
     OR NEW.body NOT LIKE '% tiene su propósito de 2027, y es: %') THEN
    NEW.special := NULL;
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS guard_special_insert ON public.posts;
CREATE TRIGGER guard_special_insert BEFORE INSERT ON public.posts
  FOR EACH ROW EXECUTE FUNCTION public.guard_special_insert();
