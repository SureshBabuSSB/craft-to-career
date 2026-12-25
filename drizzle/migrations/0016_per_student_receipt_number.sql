CREATE SEQUENCE IF NOT EXISTS public.enrollment_receipt_seq;
GRANT USAGE ON SEQUENCE public.enrollment_receipt_seq TO service_role;

ALTER TABLE public.enrollments ADD COLUMN IF NOT EXISTS receipt_no integer UNIQUE;
ALTER TABLE public.enrollments ADD COLUMN IF NOT EXISTS receipt_fy text;

CREATE OR REPLACE FUNCTION public.assign_enrollment_receipt_no()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  ist timestamp := (NEW.paid_at AT TIME ZONE 'Asia/Kolkata');
  start_year int := CASE WHEN extract(month FROM ist) >= 4 THEN extract(year FROM ist)::int ELSE extract(year FROM ist)::int - 1 END;
BEGIN
  UPDATE public.enrollments
     SET receipt_no = nextval('public.enrollment_receipt_seq'),
         receipt_fy = start_year::text || '-' || lpad(((start_year + 1) % 100)::text, 2, '0')
   WHERE id = NEW.enrollment_id AND receipt_no IS NULL;
  RETURN NEW;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.assign_enrollment_receipt_no() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS enrollment_payments_assign_receipt_no ON public.enrollment_payments;
CREATE TRIGGER enrollment_payments_assign_receipt_no
AFTER INSERT ON public.enrollment_payments
FOR EACH ROW EXECUTE FUNCTION public.assign_enrollment_receipt_no();