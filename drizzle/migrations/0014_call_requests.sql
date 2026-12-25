CREATE TABLE public.call_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL CHECK (length(name) BETWEEN 2 AND 100),
  phone text NOT NULL CHECK (phone ~ '^\+91\d{10}$'),
  background text NOT NULL CHECK (background IN ('Student','Working Designer','Career Switcher')),
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.call_requests TO authenticated;
GRANT ALL ON public.call_requests TO service_role;
ALTER TABLE public.call_requests ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins read call requests" ON public.call_requests FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));