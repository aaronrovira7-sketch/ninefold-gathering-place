CREATE OR REPLACE FUNCTION public.dump_streak_stats(photo_days date[], today date) RETURNS jsonb LANGUAGE sql IMMUTABLE SET search_path='' AS $$
  WITH real AS (SELECT DISTINCT unnest(photo_days) AS day),
  dates AS (SELECT day, false AS v FROM real
            UNION SELECT f, true FROM unnest(ARRAY['2026-12-24','2026-12-25']::date[]) f WHERE f NOT IN (SELECT day FROM real)),
  islands AS (SELECT day, v, day-(row_number() OVER (ORDER BY day))::int AS island FROM dates),
  runs AS (SELECT (count(*) FILTER (WHERE NOT v))::int AS length, max(day) AS last_day FROM islands GROUP BY island)
  SELECT jsonb_build_object('best',coalesce((SELECT max(length) FROM runs),0),'current',coalesce((SELECT length FROM runs WHERE last_day BETWEEN today-1 AND today ORDER BY last_day DESC LIMIT 1),0),'total',(SELECT count(*) FROM real));
$$;
