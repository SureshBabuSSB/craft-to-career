REVOKE INSERT, UPDATE, DELETE ON public.coupon_redemptions FROM authenticated;
DROP POLICY IF EXISTS "Admins manage redemptions" ON public.coupon_redemptions;
CREATE POLICY "Admins read redemptions" ON public.coupon_redemptions FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'::app_role));