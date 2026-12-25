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
