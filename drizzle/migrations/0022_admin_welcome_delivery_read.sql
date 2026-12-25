GRANT SELECT ON public.enrollment_welcome_emails TO authenticated;
CREATE POLICY "Admins view welcome delivery" ON public.enrollment_welcome_emails FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));
