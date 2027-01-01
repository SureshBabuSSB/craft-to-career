CREATE OR REPLACE FUNCTION public.is_test_lead_name(_name text)
RETURNS boolean
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT coalesce(_name, '') ~* '^\s*test(\s|[_:\-]|$)';
$$;

ALTER TABLE public.call_requests
  ADD COLUMN IF NOT EXISTS is_test boolean NOT NULL DEFAULT false;

ALTER TABLE public.enrollments
  ADD COLUMN IF NOT EXISTS is_test boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS receipt_number text;

ALTER TABLE public.private_payment_invites
  ADD COLUMN IF NOT EXISTS is_test boolean NOT NULL DEFAULT false;

ALTER TABLE public.webinar_registrations
  ADD COLUMN IF NOT EXISTS is_test boolean NOT NULL DEFAULT false;

ALTER TABLE public.paid_webinar_registrations
  ADD COLUMN IF NOT EXISTS is_test boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS receipt_number text;

CREATE UNIQUE INDEX IF NOT EXISTS enrollments_receipt_number_key
  ON public.enrollments (receipt_number)
  WHERE receipt_number IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS paid_webinar_registrations_receipt_number_key
  ON public.paid_webinar_registrations (receipt_number)
  WHERE receipt_number IS NOT NULL;

-- Backfill existing historical rows matching the TEST prefix rule
UPDATE public.call_requests SET is_test = true WHERE public.is_test_lead_name(name) AND is_test = false;
UPDATE public.enrollments SET is_test = true WHERE public.is_test_lead_name(name) AND is_test = false;
UPDATE public.private_payment_invites SET is_test = true WHERE public.is_test_lead_name(student_name) AND is_test = false;
UPDATE public.webinar_registrations SET is_test = true WHERE public.is_test_lead_name(name) AND is_test = false;
UPDATE public.paid_webinar_registrations SET is_test = true WHERE public.is_test_lead_name(name) AND is_test = false;

-- Server/DB-enforced triggers so client requests can never spoof is_test
CREATE OR REPLACE FUNCTION public.sync_is_test_from_name()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  NEW.is_test := public.is_test_lead_name(NEW.name);
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.sync_is_test_from_student_name()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  NEW.is_test := public.is_test_lead_name(NEW.student_name);
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_call_requests_is_test ON public.call_requests;
CREATE TRIGGER trg_call_requests_is_test
  BEFORE INSERT OR UPDATE OF name ON public.call_requests
  FOR EACH ROW EXECUTE FUNCTION public.sync_is_test_from_name();

DROP TRIGGER IF EXISTS trg_enrollments_is_test ON public.enrollments;
CREATE TRIGGER trg_enrollments_is_test
  BEFORE INSERT OR UPDATE OF name ON public.enrollments
  FOR EACH ROW EXECUTE FUNCTION public.sync_is_test_from_name();

DROP TRIGGER IF EXISTS trg_private_invites_is_test ON public.private_payment_invites;
CREATE TRIGGER trg_private_invites_is_test
  BEFORE INSERT OR UPDATE OF student_name ON public.private_payment_invites
  FOR EACH ROW EXECUTE FUNCTION public.sync_is_test_from_student_name();

DROP TRIGGER IF EXISTS trg_webinar_registrations_is_test ON public.webinar_registrations;
CREATE TRIGGER trg_webinar_registrations_is_test
  BEFORE INSERT OR UPDATE OF name ON public.webinar_registrations
  FOR EACH ROW EXECUTE FUNCTION public.sync_is_test_from_name();

DROP TRIGGER IF EXISTS trg_paid_webinar_registrations_is_test ON public.paid_webinar_registrations;
CREATE TRIGGER trg_paid_webinar_registrations_is_test
  BEFORE INSERT OR UPDATE OF name ON public.paid_webinar_registrations
  FOR EACH ROW EXECUTE FUNCTION public.sync_is_test_from_name();

-- Protect enrollment_receipt_seq from TEST enrollments
CREATE OR REPLACE FUNCTION public.assign_enrollment_receipt_no()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  ist timestamp := (NEW.paid_at AT TIME ZONE 'Asia/Kolkata');
  start_year int := CASE WHEN extract(month FROM ist) >= 4 THEN extract(year FROM ist)::int ELSE extract(year FROM ist)::int - 1 END;
  enr_is_test boolean;
  utc_stamp text := to_char((coalesce(NEW.paid_at, now()) AT TIME ZONE 'UTC'), 'YYMMDDHH24MI');
  suffix text := CASE WHEN NEW.kind = 'reservation' THEN '-R' ELSE '-F' END;
BEGIN
  SELECT is_test INTO enr_is_test FROM public.enrollments WHERE id = NEW.enrollment_id;
  IF coalesce(enr_is_test, false) THEN
    UPDATE public.enrollments
       SET receipt_no = NULL,
           receipt_fy = NULL,
           receipt_number = coalesce(receipt_number, 'CTC-TEST-' || utc_stamp || '-' || upper(substr(md5(random()::text), 1, 4)) || suffix)
     WHERE id = NEW.enrollment_id;
    RETURN NEW;
  END IF;

  UPDATE public.enrollments
     SET receipt_no = nextval('public.enrollment_receipt_seq'),
         receipt_fy = start_year::text || '-' || lpad(((start_year + 1) % 100)::text, 2, '0')
   WHERE id = NEW.enrollment_id AND receipt_no IS NULL;
  RETURN NEW;
END;
$$;

-- Protect paid_webinar_receipt_seq from TEST paid webinar payments
CREATE OR REPLACE FUNCTION public.assign_paid_webinar_receipt_no()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  ist timestamp;
  start_year int;
  utc_stamp text;
BEGIN
  IF NEW.payment_status = 'paid' THEN
    IF coalesce(NEW.is_test, false) OR public.is_test_lead_name(NEW.name) THEN
      NEW.is_test := true;
      NEW.receipt_no := NULL;
      NEW.receipt_fy := NULL;
      utc_stamp := to_char((coalesce(NEW.paid_at, now()) AT TIME ZONE 'UTC'), 'YYMMDDHH24MI');
      NEW.receipt_number := coalesce(
        NEW.receipt_number,
        'CTC-TEST-PW-' || utc_stamp || '-' || upper(substr(md5(random()::text), 1, 4))
      );
    ELSIF NEW.receipt_no IS NULL THEN
      ist := (coalesce(NEW.paid_at, now()) AT TIME ZONE 'Asia/Kolkata');
      start_year := CASE WHEN extract(month FROM ist) >= 4 THEN extract(year FROM ist)::int ELSE extract(year FROM ist)::int - 1 END;
      NEW.receipt_no := nextval('public.paid_webinar_receipt_seq');
      NEW.receipt_fy := start_year::text || '-' || lpad(((start_year + 1) % 100)::text, 2, '0');
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

-- Protect enrollment_receipt_seq from TEST 1:1 private mentorship invites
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
  utc_stamp text;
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

  IF coalesce(inv.is_test, false) OR public.is_test_lead_name(inv.student_name) THEN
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

  RETURN QUERY
  SELECT true, inv.id, inv.token, inv.call_request_id, inv.track, inv.program_label,
         inv.student_name, inv.student_email, inv.student_whatsapp, inv.amount_paise,
         inv.amount_paid_paise, inv.accept_partial, inv.receipt_no, inv.receipt_fy,
         inv.receipt_number, inv.razorpay_payment_link_id, inv.razorpay_payment_id,
         inv.paid_at, inv.welcome_sent_at;
END;
$$;

-- Exclude TEST rows from webinar_seats_left
CREATE OR REPLACE FUNCTION public.webinar_seats_left(_language text DEFAULT 'English'::text)
RETURNS integer
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT greatest(s.seat_cap - s.offline_registered - greatest((
    SELECT count(*)::int FROM public.webinar_registrations r
    WHERE r.webinar_date = s.webinar_date
      AND r.status = 'Registered'
      AND (CASE WHEN r.ad_language = 'Tamil' THEN 2 ELSE 1 END) = s.id
      AND coalesce(r.is_test, false) = false
  ) + s.online_adjustment, 0), 0)
  FROM public.webinar_settings s WHERE s.id = CASE WHEN _language = 'Tamil' THEN 2 ELSE 1 END
$$;

-- Update register_webinar & register_webinar_interest to compute is_test server-side from _name
CREATE OR REPLACE FUNCTION public.register_webinar(
  _date date, _name text, _phone text, _profile text, _source text, _language text, _sync_token text, _email text DEFAULT NULL::text
)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  digits text := right(regexp_replace(coalesce(_phone,''),'\D','','g'), 10);
  s public.webinar_settings;
  lang text := CASE WHEN _language = 'Tamil' THEN 'Tamil' ELSE 'English' END;
  mail text := nullif(lower(trim(coalesce(_email,''))), '');
  test_flag boolean := public.is_test_lead_name(_name);
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext('webinar-shared'));
  SELECT * INTO s FROM webinar_settings WHERE id = CASE WHEN lang = 'Tamil' THEN 2 ELSE 1 END;
  IF NOT FOUND OR NOT s.published OR NOT s.registration_open THEN RETURN 'closed'; END IF;
  IF _date IS DISTINCT FROM s.webinar_date OR length(trim(coalesce(_name,''))) < 2 OR length(digits) < 10
     OR _profile NOT IN ('Student','Working Professional','Already working in UI/UX or Design','Working in another field & exploring UI/UX')
     OR (mail IS NOT NULL AND (length(mail) > 254 OR mail !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$')) THEN
    RETURN 'invalid';
  END IF;
  IF EXISTS (SELECT 1 FROM webinar_registrations WHERE webinar_date = s.webinar_date AND status = 'Registered' AND right(regexp_replace(phone,'\D','','g'),10) = digits) THEN RETURN 'ok'; END IF;
  IF NOT test_flag AND public.webinar_seats_left(lang) <= 0 THEN RETURN 'full'; END IF;
  INSERT INTO webinar_registrations(webinar_date, name, phone, email, profile, source, ad_language, sync_token, status, is_test)
  VALUES (s.webinar_date, trim(_name), '+91' || digits, mail, _profile, _source, lang, _sync_token, 'Registered', test_flag);
  RETURN 'ok';
END $$;

CREATE OR REPLACE FUNCTION public.register_webinar_interest(
  _date date, _name text, _phone text, _profile text, _source text, _language text, _sync_token text, _email text DEFAULT NULL::text
)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  digits text := right(regexp_replace(coalesce(_phone,''),'\D','','g'), 10);
  s public.webinar_settings;
  lang text := CASE WHEN _language = 'Tamil' THEN 'Tamil' ELSE 'English' END;
  mail text := nullif(lower(trim(coalesce(_email,''))), '');
  test_flag boolean := public.is_test_lead_name(_name);
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext('webinar-shared'));
  SELECT * INTO s FROM webinar_settings WHERE id = CASE WHEN lang = 'Tamil' THEN 2 ELSE 1 END;
  IF NOT FOUND OR NOT s.published THEN RETURN 'closed'; END IF;
  IF s.registration_open AND public.webinar_seats_left(lang) > 0 THEN RETURN 'open'; END IF;
  IF _date IS DISTINCT FROM s.webinar_date OR length(trim(coalesce(_name,''))) < 2 OR length(digits) < 10
     OR _profile NOT IN ('Student','Working Professional','Already working in UI/UX or Design','Working in another field & exploring UI/UX')
     OR (mail IS NOT NULL AND (length(mail) > 254 OR mail !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$')) THEN
    RETURN 'invalid';
  END IF;
  IF EXISTS (SELECT 1 FROM webinar_registrations WHERE webinar_date = s.webinar_date AND right(regexp_replace(phone,'\D','','g'),10) = digits AND coalesce(ad_language,'English') = lang) THEN RETURN 'ok'; END IF;
  INSERT INTO webinar_registrations(webinar_date, name, phone, email, profile, source, ad_language, sync_token, status, is_test)
  VALUES (s.webinar_date, trim(_name), '+91' || digits, mail, _profile, _source, lang, _sync_token, 'Interested - Next Webinar', test_flag);
  RETURN 'ok';
END $$;
