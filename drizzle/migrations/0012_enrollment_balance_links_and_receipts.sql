ALTER TABLE public.enrollments
  ADD COLUMN balance_link_id text,
  ADD COLUMN balance_link_url text,
  ADD COLUMN balance_due_at timestamptz;

CREATE TABLE public.enrollment_payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  enrollment_id uuid NOT NULL REFERENCES public.enrollments(id) ON DELETE CASCADE,
  razorpay_payment_id text NOT NULL UNIQUE,
  payment_link_id text NOT NULL,
  kind text NOT NULL CHECK (kind IN ('reservation', 'balance', 'full')),
  amount integer NOT NULL CHECK (amount > 0),
  receipt_seq bigint GENERATED ALWAYS AS IDENTITY UNIQUE,
  paid_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX enrollment_payments_enrollment_idx ON public.enrollment_payments (enrollment_id);

GRANT SELECT ON public.enrollment_payments TO authenticated;
GRANT ALL ON public.enrollment_payments TO service_role;
ALTER TABLE public.enrollment_payments ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins can view enrollment payments" ON public.enrollment_payments
  FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));