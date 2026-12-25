CREATE OR REPLACE FUNCTION public.course_price(_course text)
RETURNS TABLE(value integer, fee integer, reservation integer, balance_due_days integer, accepts_coupons boolean)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT p.value, p.fee, p.reservation, p.balance_due_days, p.accepts_coupons
  FROM public.course_pricing p
  WHERE p.course = _course
$$;

REVOKE ALL ON FUNCTION public.course_price(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.course_price(text) TO anon, authenticated, service_role;

DROP POLICY IF EXISTS "Prices are public" ON public.course_pricing;
REVOKE SELECT ON public.course_pricing FROM anon;

CREATE POLICY "Admins read prices" ON public.course_pricing
  FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::app_role));