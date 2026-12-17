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
