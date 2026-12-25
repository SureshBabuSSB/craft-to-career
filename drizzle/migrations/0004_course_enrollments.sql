CREATE TABLE public.enrollments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  course text NOT NULL CHECK (course IN ('uiux','comm')),
  name text NOT NULL,
  email text NOT NULL,
  phone text NOT NULL,
  coupon_id uuid REFERENCES public.coupons(id) ON DELETE SET NULL,
  discount integer NOT NULL DEFAULT 0,
  total integer NOT NULL,
  reservation integer NOT NULL,
  amount_paid integer NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'pending',
  payment_link_id text UNIQUE,
  payment_link_url text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.enrollments TO authenticated;
GRANT ALL ON public.enrollments TO service_role;
ALTER TABLE public.enrollments ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins can view enrollments" ON public.enrollments FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));

ALTER TABLE public.coupon_redemptions ADD COLUMN enrollment_id uuid UNIQUE REFERENCES public.enrollments(id) ON DELETE SET NULL;