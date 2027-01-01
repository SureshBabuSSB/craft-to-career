-- Additive coupon support for private 1:1 mentorship payment invites
-- 1. Safely expand coupons_course_check to allow 'one-to-one' alongside 'uiux' and 'comm'
ALTER TABLE public.coupons
  DROP CONSTRAINT IF EXISTS coupons_course_check;

ALTER TABLE public.coupons
  ADD CONSTRAINT coupons_course_check CHECK (course = ANY (ARRAY['uiux'::text, 'comm'::text, 'one-to-one'::text]));

-- 2. Add base fee, coupon audit, and discount columns to private_payment_invites
ALTER TABLE public.private_payment_invites
  ADD COLUMN IF NOT EXISTS base_amount_paise integer NULL,
  ADD COLUMN IF NOT EXISTS coupon_id uuid NULL REFERENCES public.coupons(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS coupon_code text NULL,
  ADD COLUMN IF NOT EXISTS discount_paise integer NOT NULL DEFAULT 0;

ALTER TABLE public.private_payment_invites
  DROP CONSTRAINT IF EXISTS private_payment_invites_base_amount_paise_check;

ALTER TABLE public.private_payment_invites
  ADD CONSTRAINT private_payment_invites_base_amount_paise_check
  CHECK (base_amount_paise IS NULL OR (base_amount_paise >= 10000 AND base_amount_paise <= 50000000));

ALTER TABLE public.private_payment_invites
  DROP CONSTRAINT IF EXISTS private_payment_invites_discount_paise_check;

ALTER TABLE public.private_payment_invites
  ADD CONSTRAINT private_payment_invites_discount_paise_check
  CHECK (discount_paise >= 0);

-- 3. Track 1:1 private invite redemptions in coupon_redemptions (non-TEST paid invites only)
ALTER TABLE public.coupon_redemptions
  ADD COLUMN IF NOT EXISTS private_invite_id uuid NULL REFERENCES public.private_payment_invites(id) ON DELETE SET NULL;

CREATE UNIQUE INDEX IF NOT EXISTS coupon_redemptions_private_invite_id_key
  ON public.coupon_redemptions (private_invite_id)
  WHERE private_invite_id IS NOT NULL;

-- 4. Update confirm_private_invite_payment to record coupon_redemptions ONLY for non-TEST paid invites
CREATE OR REPLACE FUNCTION public.confirm_private_invite_payment(
  _link_id text,
  _payment_id text,
  _amount_paise integer,
  _paid_at timestamp with time zone DEFAULT now()
)
RETURNS TABLE(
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
  paid_at timestamp with time zone,
  welcome_sent_at timestamp with time zone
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
  utc_stamp text;
  is_test_row boolean;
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

  is_test_row := coalesce(inv.is_test, false) OR public.is_test_lead_name(inv.student_name);

  IF is_test_row THEN
    seq_no := NULL;
    fy := NULL;
    utc_stamp := to_char((coalesce(_paid_at, now()) AT TIME ZONE 'UTC'), 'YYMMDDHH24MI');
    rec_num := 'CTC-TEST-' || utc_stamp || '-' || upper(substr(md5(random()::text), 1, 4)) || '-F';
  ELSE
    ist := coalesce(_paid_at, now()) AT TIME ZONE 'Asia/Kolkata';
    start_year := CASE WHEN extract(month FROM ist) >= 4 THEN extract(year FROM ist)::int ELSE extract(year FROM ist)::int - 1 END;
    fy := start_year::text || '-' || lpad(((start_year + 1) % 100)::text, 2, '0');
    seq_no := nextval('public.enrollment_receipt_seq');
    rec_num := 'CTC-WEB-' || fy || '-' || lpad(seq_no::text, 3, '0') || '-F';
  END IF;

  UPDATE public.private_payment_invites AS p
     SET status = 'paid',
         razorpay_payment_id = _payment_id,
         amount_paid_paise = coalesce(nullif(_amount_paise, 0), p.amount_paise),
         receipt_no = seq_no,
         receipt_fy = fy,
         receipt_number = rec_num,
         paid_at = coalesce(_paid_at, now()),
         updated_at = now()
   WHERE p.id = inv.id
   RETURNING * INTO inv;

  IF inv.coupon_id IS NOT NULL AND NOT is_test_row THEN
    INSERT INTO public.coupon_redemptions (coupon_id, email, private_invite_id)
    VALUES (inv.coupon_id, coalesce(nullif(lower(trim(inv.student_email)), ''), inv.student_whatsapp), inv.id)
    ON CONFLICT (private_invite_id) WHERE private_invite_id IS NOT NULL DO NOTHING;
  END IF;

  RETURN QUERY
  SELECT true, inv.id, inv.token, inv.call_request_id, inv.track, inv.program_label,
         inv.student_name, inv.student_email, inv.student_whatsapp, inv.amount_paise,
         inv.amount_paid_paise, inv.accept_partial, inv.receipt_no, inv.receipt_fy,
         inv.receipt_number, inv.razorpay_payment_link_id, inv.razorpay_payment_id,
         inv.paid_at, inv.welcome_sent_at;
END;
$$;
