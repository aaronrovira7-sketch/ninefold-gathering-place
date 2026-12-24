-- 24 y 25 de diciembre de 2026: nadie pierde la racha (esos días no suman ni rompen).
CREATE OR REPLACE FUNCTION public.my_streak() RETURNS integer
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  WITH real AS (SELECT DISTINCT day::date AS day FROM public.dumps WHERE user_id = auth.uid()),
  d AS (SELECT day, false AS v FROM real
        UNION SELECT f, true FROM unnest(ARRAY['2026-12-24','2026-12-25']::date[]) f WHERE f NOT IN (SELECT day FROM real)),
  r AS (SELECT day, v, day - (row_number() OVER (ORDER BY day))::int AS g FROM d),
  m AS (SELECT max(day) AS m FROM d)
  SELECT COALESCE((
    SELECT count(*) FILTER (WHERE NOT v)::int FROM r
    WHERE g = (SELECT g FROM r WHERE day = (SELECT m FROM m))
      AND (SELECT m FROM m) >= (now() AT TIME ZONE 'Europe/Madrid')::date - 1
  ), 0);
$$;
REVOKE ALL ON FUNCTION public.my_streak() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.my_streak() TO authenticated;
