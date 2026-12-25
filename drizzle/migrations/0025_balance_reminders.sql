CREATE TABLE public.balance_reminders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  enrollment_id uuid NOT NULL REFERENCES public.enrollments(id) ON DELETE CASCADE,
  due_at timestamptz NOT NULL,
  kind text NOT NULL CHECK (kind IN ('student_reminder', 'owner_overdue_alert')),
  status text NOT NULL DEFAULT 'sending' CHECK (status IN ('sending', 'sent', 'failed')),
  message_id text,
  last_error text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (enrollment_id, due_at, kind)
);
GRANT SELECT ON public.balance_reminders TO authenticated;
GRANT ALL ON public.balance_reminders TO service_role;
ALTER TABLE public.balance_reminders ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins read balance reminders" ON public.balance_reminders
  FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));