CREATE SEQUENCE public.paid_webinar_receipt_seq;
ALTER TABLE public.paid_webinar_registrations ADD COLUMN receipt_no integer, ADD COLUMN receipt_fy text;
CREATE UNIQUE INDEX paid_webinar_receipt_no_idx ON public.paid_webinar_registrations(receipt_no) WHERE receipt_no IS NOT NULL;

CREATE FUNCTION public.assign_paid_webinar_receipt_no() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE
  ist timestamp;
  start_year int;
BEGIN
  IF NEW.payment_status = 'paid' AND NEW.receipt_no IS NULL THEN
    ist := (coalesce(NEW.paid_at, now()) AT TIME ZONE 'Asia/Kolkata');
    start_year := CASE WHEN extract(month FROM ist) >= 4 THEN extract(year FROM ist)::int ELSE extract(year FROM ist)::int - 1 END;
    NEW.receipt_no := nextval('public.paid_webinar_receipt_seq');
    NEW.receipt_fy := start_year::text || '-' || lpad(((start_year + 1) % 100)::text, 2, '0');
  END IF;
  RETURN NEW;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.assign_paid_webinar_receipt_no() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER paid_webinar_assign_receipt_no BEFORE INSERT OR UPDATE ON public.paid_webinar_registrations FOR EACH ROW EXECUTE FUNCTION public.assign_paid_webinar_receipt_no();
UPDATE public.paid_webinar_registrations SET payment_status = payment_status WHERE payment_status = 'paid' AND receipt_no IS NULL;

CREATE TABLE public.paid_webinar_meet_deliveries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  registration_id uuid NOT NULL UNIQUE REFERENCES public.paid_webinar_registrations(id) ON DELETE CASCADE,
  track text NOT NULL CHECK (track IN ('tamil','english')),
  session_start timestamptz NOT NULL,
  send_at timestamptz NOT NULL,
  meet_link text NOT NULL CHECK (meet_link ~ '^https://meet\.google\.com/[a-z]{3}-[a-z]{4}-[a-z]{3}(\?[^[:space:]]*)?$'),
  note text NOT NULL DEFAULT '' CHECK (length(note) <= 1000),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','scheduled','sending','sent','failed','uncertain','cancelled')),
  run_id text,
  error text,
  sent_at timestamptz,
  attempt integer NOT NULL DEFAULT 0,
  resend boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX paid_webinar_meet_deliveries_track_idx ON public.paid_webinar_meet_deliveries(track, created_at DESC);
GRANT SELECT ON public.paid_webinar_meet_deliveries TO authenticated;
GRANT ALL ON public.paid_webinar_meet_deliveries TO service_role;
ALTER TABLE public.paid_webinar_meet_deliveries ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins read paid meet deliveries" ON public.paid_webinar_meet_deliveries FOR SELECT TO authenticated USING ((select public.has_role((select auth.uid()), 'admin')));