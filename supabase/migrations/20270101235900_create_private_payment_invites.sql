CREATE TABLE IF NOT EXISTS public.private_payment_invites (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  token text NOT NULL UNIQUE,
  call_request_id uuid REFERENCES public.call_requests(id) ON DELETE SET NULL,
  track text NOT NULL DEFAULT 'one-to-one' CHECK (track = 'one-to-one'),
  program_label text NOT NULL DEFAULT '1:1 Mentorship Program',
  student_name text NOT NULL CHECK (length(trim(student_name)) >= 2 AND length(student_name) <= 100),
  student_email text NOT NULL DEFAULT '',
  student_whatsapp text NOT NULL DEFAULT '',
  amount_paise integer NOT NULL DEFAULT 2399900 CHECK (amount_paise >= 10000 AND amount_paise <= 50000000),
  accept_partial boolean NOT NULL DEFAULT false,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'paid', 'expired', 'revoked')),
  receipt_no integer UNIQUE,
  receipt_fy text,
  receipt_number text UNIQUE,
  razorpay_payment_link_id text UNIQUE,
  razorpay_payment_link_url text,
  razorpay_payment_id text UNIQUE,
  amount_paid_paise integer NOT NULL DEFAULT 0,
  welcome_sent_at timestamptz,
  crm_forwarded_at timestamptz,
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  paid_at timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS private_payment_invites_call_request_idx
  ON public.private_payment_invites (call_request_id, created_at DESC);

ALTER TABLE public.private_payment_invites ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admins manage private payment invites" ON public.private_payment_invites;
CREATE POLICY "Admins manage private payment invites"
  ON public.private_payment_invites
  FOR ALL
  TO authenticated
  USING (public.has_role((SELECT auth.uid()), 'admin'))
  WITH CHECK (public.has_role((SELECT auth.uid()), 'admin'));

CREATE OR REPLACE FUNCTION public.confirm_private_invite_payment(
  _link_id text,
  _payment_id text,
  _amount_paise integer,
  _paid_at timestamptz DEFAULT now()
)
RETURNS TABLE (
  transitioned boolean,
  invite_id uuid,
  token text,
  call_request_id uuid,
  track text,
  program_label text,
  student_name text,
  student_email text,
  student_whatsapp text,
  amount_paise integer,
  amount_paid_paise integer,
  accept_partial boolean,
  receipt_no integer,
  receipt_fy text,
  receipt_number text,
  razorpay_payment_link_id text,
  razorpay_payment_id text,
  paid_at timestamptz,
  welcome_sent_at timestamptz
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  inv public.private_payment_invites%ROWTYPE;
  ist timestamp;
  start_year int;
  fy text;
  seq_no int;
  rec_num text;
BEGIN
  SELECT * INTO inv
  FROM public.private_payment_invites AS p
  WHERE p.razorpay_payment_link_id = _link_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN;
  END IF;

  IF inv.status = 'paid' THEN
    RETURN QUERY
    SELECT false, inv.id, inv.token, inv.call_request_id, inv.track, inv.program_label,
           inv.student_name, inv.student_email, inv.student_whatsapp, inv.amount_paise,
           inv.amount_paid_paise, inv.accept_partial, inv.receipt_no, inv.receipt_fy,
           inv.receipt_number, inv.razorpay_payment_link_id, inv.razorpay_payment_id,
           inv.paid_at, inv.welcome_sent_at;
    RETURN;
  END IF;

  ist := COALESCE(_paid_at, now()) AT TIME ZONE 'Asia/Kolkata';
  start_year := CASE WHEN extract(month FROM ist) >= 4 THEN extract(year FROM ist)::int ELSE extract(year FROM ist)::int - 1 END;
  fy := start_year::text || '-' || lpad(((start_year + 1) % 100)::text, 2, '0');
  seq_no := nextval('public.enrollment_receipt_seq');
  rec_num := 'CTC-WEB-' || fy || '-' || lpad(seq_no::text, 3, '0') || '-F';

  UPDATE public.private_payment_invites AS p
     SET status = 'paid',
         razorpay_payment_id = _payment_id,
         amount_paid_paise = COALESCE(NULLIF(_amount_paise, 0), p.amount_paise),
         receipt_no = seq_no,
         receipt_fy = fy,
         receipt_number = rec_num,
         paid_at = COALESCE(_paid_at, now()),
         updated_at = now()
   WHERE p.id = inv.id
   RETURNING * INTO inv;

  RETURN QUERY
  SELECT true, inv.id, inv.token, inv.call_request_id, inv.track, inv.program_label,
         inv.student_name, inv.student_email, inv.student_whatsapp, inv.amount_paise,
         inv.amount_paid_paise, inv.accept_partial, inv.receipt_no, inv.receipt_fy,
         inv.receipt_number, inv.razorpay_payment_link_id, inv.razorpay_payment_id,
         inv.paid_at, inv.welcome_sent_at;
END;
$$;

REVOKE ALL ON FUNCTION public.confirm_private_invite_payment(text, text, integer, timestamptz) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.confirm_private_invite_payment(text, text, integer, timestamptz) TO service_role;
