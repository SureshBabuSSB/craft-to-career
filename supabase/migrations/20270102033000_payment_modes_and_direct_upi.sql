-- Per-program payment mode switcher (Razorpay / Direct UPI / Both) + Hybrid HDFC Bank Credit Auto-Match & Admin Approval

-- 1. Per-program payment mode settings
CREATE TABLE IF NOT EXISTS public.payment_mode_settings (
  program_key text PRIMARY KEY CHECK (program_key IN ('uiux', 'communication', 'one_to_one')),
  program_label text NOT NULL,
  payment_mode text NOT NULL DEFAULT 'razorpay' CHECK (payment_mode IN ('razorpay', 'direct_upi', 'both')),
  updated_at timestamptz NOT NULL DEFAULT now()
);

INSERT INTO public.payment_mode_settings (program_key, program_label, payment_mode)
VALUES
  ('uiux', 'UI/UX + AI Design', 'razorpay'),
  ('communication', 'Career Communication', 'razorpay'),
  ('one_to_one', '1:1 Mentorship Program', 'razorpay')
ON CONFLICT (program_key) DO NOTHING;

ALTER TABLE public.payment_mode_settings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public read payment modes" ON public.payment_mode_settings;
CREATE POLICY "Public read payment modes"
  ON public.payment_mode_settings
  FOR SELECT
  TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS "Admins manage payment modes" ON public.payment_mode_settings;
CREATE POLICY "Admins manage payment modes"
  ON public.payment_mode_settings
  FOR ALL
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::public.app_role))
  WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));

-- 2. Single-row UPI receiving configuration
CREATE TABLE IF NOT EXISTS public.upi_config (
  id integer PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  upi_id text NOT NULL DEFAULT '',
  payee_name text NOT NULL DEFAULT 'Craft to Career',
  qr_image_url text NOT NULL DEFAULT '',
  updated_at timestamptz NOT NULL DEFAULT now()
);

INSERT INTO public.upi_config (id, upi_id, payee_name, qr_image_url)
VALUES (1, '', 'Craft to Career', '')
ON CONFLICT (id) DO NOTHING;

ALTER TABLE public.upi_config ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public read UPI config when enabled" ON public.upi_config;
CREATE POLICY "Public read UPI config when enabled"
  ON public.upi_config
  FOR SELECT
  TO anon, authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.payment_mode_settings p
      WHERE p.payment_mode IN ('direct_upi', 'both')
    )
  );

DROP POLICY IF EXISTS "Admins manage UPI config" ON public.upi_config;
CREATE POLICY "Admins manage UPI config"
  ON public.upi_config
  FOR ALL
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::public.app_role))
  WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));

-- 3. Bank credits table synced from HDFC credit emails (service_role only)
CREATE TABLE IF NOT EXISTS public.upi_bank_credits (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  utr text UNIQUE NOT NULL CHECK (utr ~ '^[0-9]{12}$'),
  amount_paise integer NOT NULL CHECK (amount_paise > 0),
  received_at timestamptz NOT NULL,
  source text NOT NULL DEFAULT 'hdfc_email',
  matched_submission_id uuid NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.upi_bank_credits ENABLE ROW LEVEL SECURITY;
-- Zero anon/authenticated policies: strictly service_role only.

-- 4. Student Direct UPI submissions
CREATE TABLE IF NOT EXISTS public.upi_payment_submissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  program_key text NOT NULL CHECK (program_key IN ('uiux', 'communication', 'one_to_one')),
  invite_id uuid NULL REFERENCES public.private_payment_invites(id) ON DELETE SET NULL,
  enrollment_id uuid NULL REFERENCES public.enrollments(id) ON DELETE SET NULL,
  coupon_id uuid NULL REFERENCES public.coupons(id) ON DELETE SET NULL,
  student_name text NOT NULL CHECK (length(trim(student_name)) >= 2 AND length(student_name) <= 100),
  student_email text NOT NULL,
  student_whatsapp text NOT NULL,
  payment_kind text NOT NULL CHECK (payment_kind IN ('full', 'reservation', 'partial')),
  total_amount_paise integer NULL CHECK (total_amount_paise IS NULL OR total_amount_paise > 0),
  expected_amount_paise integer NOT NULL CHECK (expected_amount_paise > 0),
  utr text UNIQUE NOT NULL CHECK (utr ~ '^[0-9]{12}$'),
  note text NULL,
  status text NOT NULL DEFAULT 'pending_verification' CHECK (status IN ('pending_verification', 'approved', 'rejected')),
  verification_method text NULL CHECK (verification_method IS NULL OR verification_method IN ('auto_hdfc_email', 'admin_manual')),
  receipt_number text NULL,
  is_test boolean NOT NULL DEFAULT false,
  welcome_sent_at timestamptz NULL,
  crm_forwarded_at timestamptz NULL,
  verified_at timestamptz NULL,
  rejected_reason text NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS upi_payment_submissions_status_idx
  ON public.upi_payment_submissions (status, created_at DESC);

ALTER TABLE public.upi_payment_submissions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admins manage UPI submissions" ON public.upi_payment_submissions;
CREATE POLICY "Admins manage UPI submissions"
  ON public.upi_payment_submissions
  FOR ALL
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::public.app_role))
  WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));

CREATE OR REPLACE FUNCTION public.sync_upi_submission_is_test()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  NEW.is_test := coalesce(NEW.is_test, false) OR public.is_test_lead_name(NEW.student_name);
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_upi_submission_is_test ON public.upi_payment_submissions;
CREATE TRIGGER trg_upi_submission_is_test
  BEFORE INSERT OR UPDATE OF student_name, is_test
  ON public.upi_payment_submissions
  FOR EACH ROW
  EXECUTE FUNCTION public.sync_upi_submission_is_test();

-- 5. Atomic receipt + enrollment/invite approval RPC (prevents double receipts/emails under race)
CREATE OR REPLACE FUNCTION public.approve_upi_submission(
  _submission_id uuid,
  _method text DEFAULT 'admin_manual'
)
RETURNS TABLE(
  transitioned boolean,
  submission_id uuid,
  program_key text,
  invite_id uuid,
  enrollment_id uuid,
  student_name text,
  student_email text,
  student_whatsapp text,
  payment_kind text,
  total_amount_paise integer,
  expected_amount_paise integer,
  previous_paid_paise integer,
  total_paid_paise integer,
  balance_paise integer,
  utr text,
  status text,
  verification_method text,
  receipt_number text,
  is_test boolean,
  verified_at timestamptz,
  created_at timestamptz
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  sub public.upi_payment_submissions%ROWTYPE;
  inv public.private_payment_invites%ROWTYPE;
  ist timestamp;
  start_year int;
  fy text;
  seq_no int;
  rec_num text;
  utc_stamp text;
  suffix text;
  is_test_row boolean;
  resolved_total_paise integer;
  prev_paid_paise integer := 0;
  new_paid_paise integer := 0;
  bal_paise integer := 0;
  v_enr_id uuid;
  v_course_key text;
  v_total_rupees integer;
  v_paid_rupees integer;
  v_discount_rupees integer := 0;
  v_enr_kind text;
  v_now timestamptz := now();
BEGIN
  IF _method NOT IN ('auto_hdfc_email', 'admin_manual') THEN
    RAISE EXCEPTION 'Invalid verification method: %', _method;
  END IF;

  SELECT * INTO sub
  FROM public.upi_payment_submissions s
  WHERE s.id = _submission_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'UPI submission not found';
  END IF;

  IF sub.status = 'rejected' THEN
    RAISE EXCEPTION 'Rejected UPI submission cannot be approved';
  END IF;

  IF sub.status = 'approved' THEN
    resolved_total_paise := coalesce(sub.total_amount_paise, sub.expected_amount_paise);
    IF sub.invite_id IS NOT NULL THEN
      SELECT * INTO inv FROM public.private_payment_invites p WHERE p.id = sub.invite_id;
      IF FOUND THEN
        resolved_total_paise := inv.amount_paise;
        new_paid_paise := inv.amount_paid_paise;
        prev_paid_paise := greatest(new_paid_paise - sub.expected_amount_paise, 0);
        bal_paise := greatest(resolved_total_paise - new_paid_paise, 0);
      END IF;
    ELSE
      new_paid_paise := sub.expected_amount_paise;
      bal_paise := greatest(resolved_total_paise - new_paid_paise, 0);
    END IF;

    RETURN QUERY
    SELECT false, sub.id, sub.program_key, sub.invite_id, sub.enrollment_id,
           sub.student_name, sub.student_email, sub.student_whatsapp, sub.payment_kind,
           resolved_total_paise, sub.expected_amount_paise, prev_paid_paise, new_paid_paise, bal_paise,
           sub.utr, sub.status, sub.verification_method, sub.receipt_number, sub.is_test,
           sub.verified_at, sub.created_at;
    RETURN;
  END IF;

  is_test_row := coalesce(sub.is_test, false) OR public.is_test_lead_name(sub.student_name);
  resolved_total_paise := coalesce(sub.total_amount_paise, sub.expected_amount_paise);

  IF sub.invite_id IS NOT NULL THEN
    SELECT * INTO inv
    FROM public.private_payment_invites p
    WHERE p.id = sub.invite_id
    FOR UPDATE;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Linked private invite not found';
    END IF;

    is_test_row := is_test_row OR coalesce(inv.is_test, false) OR public.is_test_lead_name(inv.student_name);
    resolved_total_paise := inv.amount_paise;
    prev_paid_paise := coalesce(inv.amount_paid_paise, 0);
    new_paid_paise := prev_paid_paise + sub.expected_amount_paise;
    bal_paise := greatest(resolved_total_paise - new_paid_paise, 0);
  ELSE
    prev_paid_paise := 0;
    new_paid_paise := sub.expected_amount_paise;
    bal_paise := greatest(resolved_total_paise - new_paid_paise, 0);
  END IF;

  suffix := CASE WHEN bal_paise > 0 OR sub.payment_kind = 'reservation' THEN '-R' ELSE '-F' END;
  IF is_test_row THEN
    seq_no := NULL;
    fy := NULL;
    utc_stamp := to_char((v_now AT TIME ZONE 'UTC'), 'YYMMDDHH24MI');
    rec_num := 'CTC-TEST-' || utc_stamp || '-' || upper(substr(md5(random()::text), 1, 4)) || suffix;
  ELSIF sub.invite_id IS NOT NULL AND inv.receipt_no IS NOT NULL THEN
    seq_no := inv.receipt_no;
    ist := v_now AT TIME ZONE 'Asia/Kolkata';
    start_year := CASE WHEN extract(month FROM ist) >= 4 THEN extract(year FROM ist)::int ELSE extract(year FROM ist)::int - 1 END;
    fy := coalesce(inv.receipt_fy, start_year::text || '-' || lpad(((start_year + 1) % 100)::text, 2, '0'));
    rec_num := 'CTC-WEB-' || fy || '-' || lpad(seq_no::text, 3, '0') || suffix;
  ELSE
    ist := v_now AT TIME ZONE 'Asia/Kolkata';
    start_year := CASE WHEN extract(month FROM ist) >= 4 THEN extract(year FROM ist)::int ELSE extract(year FROM ist)::int - 1 END;
    fy := start_year::text || '-' || lpad(((start_year + 1) % 100)::text, 2, '0');
    seq_no := nextval('public.enrollment_receipt_seq');
    rec_num := 'CTC-WEB-' || fy || '-' || lpad(seq_no::text, 3, '0') || suffix;
  END IF;

  v_enr_id := sub.enrollment_id;

  IF sub.invite_id IS NOT NULL THEN
    UPDATE public.private_payment_invites AS p
       SET amount_paid_paise = new_paid_paise,
           status = CASE WHEN bal_paise = 0 THEN 'paid' ELSE p.status END,
           paid_at = CASE WHEN bal_paise = 0 THEN coalesce(p.paid_at, v_now) ELSE p.paid_at END,
           razorpay_payment_id = coalesce(p.razorpay_payment_id, 'UPI_' || sub.utr),
           receipt_no = CASE WHEN NOT is_test_row AND p.receipt_no IS NULL THEN seq_no ELSE p.receipt_no END,
           receipt_fy = CASE WHEN NOT is_test_row AND p.receipt_fy IS NULL THEN fy ELSE p.receipt_fy END,
           receipt_number = CASE WHEN bal_paise = 0 THEN rec_num ELSE coalesce(p.receipt_number, rec_num) END,
           is_test = is_test_row,
           updated_at = v_now
     WHERE p.id = inv.id;

    IF inv.coupon_id IS NOT NULL AND NOT is_test_row THEN
      INSERT INTO public.coupon_redemptions (coupon_id, email, private_invite_id)
      VALUES (inv.coupon_id, coalesce(nullif(lower(trim(sub.student_email)), ''), sub.student_whatsapp), inv.id)
      ON CONFLICT (private_invite_id) WHERE private_invite_id IS NOT NULL DO NOTHING;
    END IF;
  ELSE
    v_course_key := CASE WHEN sub.program_key = 'communication' THEN 'comm' ELSE 'uiux' END;
    v_total_rupees := round(resolved_total_paise / 100.0)::int;
    v_paid_rupees := round(sub.expected_amount_paise / 100.0)::int;
    v_enr_kind := CASE WHEN bal_paise > 0 OR sub.payment_kind = 'reservation' THEN 'reservation' ELSE 'full' END;

    IF sub.coupon_id IS NOT NULL THEN
      SELECT coalesce(discount, 0) INTO v_discount_rupees FROM public.coupons WHERE id = sub.coupon_id;
    END IF;

    IF v_enr_id IS NULL THEN
      INSERT INTO public.enrollments (
        course, name, email, phone, coupon_id, discount, total, reservation,
        amount_paid, status, receipt_no, receipt_fy, receipt_number, is_test
      ) VALUES (
        v_course_key,
        sub.student_name,
        lower(trim(sub.student_email)),
        right(regexp_replace(sub.student_whatsapp, '\D', '', 'g'), 10),
        sub.coupon_id,
        v_discount_rupees,
        v_total_rupees,
        v_paid_rupees,
        v_paid_rupees,
        CASE WHEN bal_paise = 0 THEN 'paid' ELSE 'reserved' END,
        seq_no,
        fy,
        rec_num,
        is_test_row
      )
      RETURNING id INTO v_enr_id;
    ELSE
      UPDATE public.enrollments e
         SET amount_paid = v_paid_rupees,
             status = CASE WHEN bal_paise = 0 THEN 'paid' ELSE 'reserved' END,
             receipt_no = coalesce(e.receipt_no, seq_no),
             receipt_fy = coalesce(e.receipt_fy, fy),
             receipt_number = coalesce(e.receipt_number, rec_num),
             is_test = is_test_row,
             updated_at = v_now
       WHERE e.id = v_enr_id;
    END IF;

    INSERT INTO public.enrollment_payments (
      enrollment_id, razorpay_payment_id, payment_link_id, kind, amount, paid_at
    ) VALUES (
      v_enr_id,
      'UPI_' || sub.utr,
      'direct_upi_' || sub.id::text,
      v_enr_kind,
      v_paid_rupees,
      v_now
    )
    ON CONFLICT (razorpay_payment_id) DO NOTHING;

    IF sub.coupon_id IS NOT NULL AND NOT is_test_row THEN
      INSERT INTO public.coupon_redemptions (coupon_id, email, enrollment_id)
      VALUES (sub.coupon_id, lower(trim(sub.student_email)), v_enr_id)
      ON CONFLICT (enrollment_id) DO NOTHING;
    END IF;
  END IF;

  UPDATE public.upi_payment_submissions s
     SET status = 'approved',
         verification_method = _method,
         receipt_number = rec_num,
         enrollment_id = v_enr_id,
         is_test = is_test_row,
         verified_at = v_now
   WHERE s.id = sub.id
   RETURNING * INTO sub;

  UPDATE public.upi_bank_credits b
     SET matched_submission_id = sub.id
   WHERE b.utr = sub.utr AND b.matched_submission_id IS NULL;

  RETURN QUERY
  SELECT true, sub.id, sub.program_key, sub.invite_id, sub.enrollment_id,
         sub.student_name, sub.student_email, sub.student_whatsapp, sub.payment_kind,
         resolved_total_paise, sub.expected_amount_paise, prev_paid_paise, new_paid_paise, bal_paise,
         sub.utr, sub.status, sub.verification_method, sub.receipt_number, sub.is_test,
         sub.verified_at, sub.created_at;
END;
$$;

REVOKE ALL ON FUNCTION public.approve_upi_submission(uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.approve_upi_submission(uuid, text) TO service_role;
