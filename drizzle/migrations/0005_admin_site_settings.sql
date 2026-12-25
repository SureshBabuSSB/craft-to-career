CREATE TABLE public.webinar_settings (
  id int PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  title text NOT NULL DEFAULT 'UI/UX + AI Design',
  webinar_date date NOT NULL,
  start_time time,
  details text NOT NULL DEFAULT '',
  published boolean NOT NULL DEFAULT false,
  seat_cap int NOT NULL DEFAULT 30 CHECK (seat_cap >= 0),
  offline_registered int NOT NULL DEFAULT 0 CHECK (offline_registered >= 0),
  registration_open boolean NOT NULL DEFAULT true,
  banner_enabled boolean NOT NULL DEFAULT false,
  banner_headline text NOT NULL DEFAULT '',
  banner_text text NOT NULL DEFAULT '',
  banner_cta_label text NOT NULL DEFAULT 'Join the Webinar',
  banner_cta_url text NOT NULL DEFAULT '/webinar',
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, UPDATE ON public.webinar_settings TO authenticated;
GRANT ALL ON public.webinar_settings TO service_role;
ALTER TABLE public.webinar_settings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins read webinar settings" ON public.webinar_settings FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins update webinar settings" ON public.webinar_settings FOR UPDATE TO authenticated USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));

INSERT INTO public.webinar_settings (title, webinar_date, published, seat_cap, offline_registered, registration_open, banner_enabled, banner_headline, banner_text, banner_cta_label, banner_cta_url)
VALUES ('UI/UX + AI Design', '2026-11-22', true, 30, 8, true, true, 'DECEMBER COHORT — ENROLLMENT NOW OPEN', 'Join our upcoming webinar to understand the program, learning journey, and enrollment details.', 'Join the Webinar', '/webinar');

CREATE TABLE public.course_pricing (
  course text PRIMARY KEY CHECK (course IN ('uiux','comm')),
  value int NOT NULL CHECK (value >= 0),
  fee int NOT NULL CHECK (fee > 0),
  reservation int NOT NULL CHECK (reservation > 0),
  balance_due_days int NOT NULL DEFAULT 7 CHECK (balance_due_days > 0),
  accepts_coupons boolean NOT NULL DEFAULT false,
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (reservation <= fee)
);
GRANT SELECT ON public.course_pricing TO anon, authenticated;
GRANT UPDATE ON public.course_pricing TO authenticated;
GRANT ALL ON public.course_pricing TO service_role;
ALTER TABLE public.course_pricing ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Prices are public" ON public.course_pricing FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Admins update prices" ON public.course_pricing FOR UPDATE TO authenticated USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));
INSERT INTO public.course_pricing (course, value, fee, reservation, balance_due_days, accepts_coupons) VALUES
  ('uiux', 14999, 8999, 1500, 7, true),
  ('comm', 17999, 9999, 2500, 7, false);

CREATE OR REPLACE FUNCTION public.webinar_seats_left()
RETURNS integer LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT greatest(s.seat_cap - s.offline_registered - (SELECT count(*)::int FROM public.webinar_registrations r WHERE r.webinar_date = s.webinar_date), 0)
  FROM public.webinar_settings s WHERE s.id = 1
$$;
GRANT EXECUTE ON FUNCTION public.webinar_seats_left() TO anon, authenticated;

-- Published webinar + banner for the public site. Unpublished webinar details are never returned.
CREATE OR REPLACE FUNCTION public.public_site_settings()
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT jsonb_build_object(
    'webinar', CASE WHEN s.published THEN jsonb_build_object(
      'title', s.title, 'date', s.webinar_date, 'start_time', s.start_time, 'details', s.details,
      'seat_cap', s.seat_cap, 'seats_left', public.webinar_seats_left(), 'registration_open', s.registration_open) END,
    'banner', CASE WHEN s.banner_enabled THEN jsonb_build_object(
      'headline', s.banner_headline, 'text', s.banner_text, 'cta_label', s.banner_cta_label, 'cta_url', s.banner_cta_url, 'version', extract(epoch from s.updated_at)::bigint) END,
    'pricing', (SELECT jsonb_object_agg(p.course, jsonb_build_object('value', p.value, 'fee', p.fee, 'reservation', p.reservation, 'balance_due_days', p.balance_due_days, 'accepts_coupons', p.accepts_coupons)) FROM public.course_pricing p)
  ) FROM public.webinar_settings s WHERE s.id = 1
$$;
GRANT EXECUTE ON FUNCTION public.public_site_settings() TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.register_webinar(_date date, _name text, _phone text, _profile text)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $function$
DECLARE digits text := right(regexp_replace(coalesce(_phone,''),'\D','','g'), 10); s public.webinar_settings;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext('webinar-shared'));
  SELECT * INTO s FROM webinar_settings WHERE id = 1;
  IF NOT FOUND OR NOT s.published OR NOT s.registration_open THEN RETURN 'closed'; END IF;
  IF _date IS DISTINCT FROM s.webinar_date OR length(trim(coalesce(_name,''))) < 2 OR length(digits) < 10
     OR _profile NOT IN ('Student','Working Professional','Already working in UI/UX or Design','Working in another field & exploring UI/UX') THEN
    RETURN 'invalid';
  END IF;
  IF EXISTS (SELECT 1 FROM webinar_registrations WHERE webinar_date = s.webinar_date AND right(regexp_replace(phone,'\D','','g'),10) = digits) THEN RETURN 'duplicate'; END IF;
  IF public.webinar_seats_left() <= 0 THEN RETURN 'full'; END IF;
  INSERT INTO webinar_registrations(webinar_date,name,phone,profile) VALUES (s.webinar_date, trim(_name), '+91' || digits, _profile);
  RETURN 'ok';
END $function$;
GRANT EXECUTE ON FUNCTION public.register_webinar(date, text, text, text) TO anon, authenticated;