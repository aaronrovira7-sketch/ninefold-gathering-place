-- Read-only regression checks for the actual database ranking calculation.
SELECT
 public.dump_streak_stats(ARRAY['2026-12-01','2026-12-02','2026-12-04']::date[], '2026-12-04') = '{"best":2,"current":1,"total":3}'::jsonb AS missed_day_breaks_current,
 public.dump_streak_stats(ARRAY['2026-12-01','2026-12-02']::date[], '2026-12-04') = '{"best":2,"current":0,"total":2}'::jsonb AS absent_today_and_yesterday_breaks_streak,
 public.dump_streak_stats(ARRAY['2026-12-01','2026-12-02']::date[], '2026-12-03')->>'current' = '2' AS yesterday_remains_active,
 public.dump_streak_stats(ARRAY[]::date[], '2027-01-01') = '{"best":0,"current":0,"total":0}'::jsonb AS empty_month_resets,
 (public.dump_streak_stats(ARRAY['2026-12-01','2026-12-02']::date[], '2026-12-04')->>'best') = (public.dump_streak_stats(ARRAY['2026-12-03','2026-12-04']::date[], '2026-12-04')->>'best') AS equal_longest_streaks_tie;
