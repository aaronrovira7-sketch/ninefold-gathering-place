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
