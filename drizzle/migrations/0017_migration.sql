ALTER TABLE public.webinar_settings DROP CONSTRAINT webinar_settings_id_check;
ALTER TABLE public.webinar_settings ADD CONSTRAINT webinar_settings_id_check CHECK (id IN (1, 2));

-- Row 1 = English webinar (also holds banner and cohort), row 2 = Tamil webinar.
INSERT INTO public.webinar_settings (id, title, webinar_date, start_time, details, published, seat_cap, registration_open)
SELECT 2, 'A Practical Look at Modern UX + AI', webinar_date, start_time, '', published, seat_cap, registration_open
FROM public.webinar_settings WHERE id = 1
ON CONFLICT (id) DO NOTHING;

DROP FUNCTION IF EXISTS public.webinar_seats_left();
CREATE OR REPLACE FUNCTION public.webinar_seats_left(_language text DEFAULT 'English')
RETURNS integer LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT greatest(s.seat_cap - s.offline_registered - greatest((
    SELECT count(*)::int FROM public.webinar_registrations r
    WHERE r.webinar_date = s.webinar_date AND (CASE WHEN r.ad_language = 'Tamil' THEN 2 ELSE 1 END) = s.id
  ) + s.online_adjustment, 0), 0)
  FROM public.webinar_settings s WHERE s.id = CASE WHEN _language = 'Tamil' THEN 2 ELSE 1 END
$$;
REVOKE EXECUTE ON FUNCTION public.webinar_seats_left(text) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.public_site_settings()
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT jsonb_build_object(
    'webinar', CASE WHEN s.published THEN jsonb_build_object(
      'title', s.title, 'date', s.webinar_date, 'start_time', s.start_time, 'details', s.details,
      'seat_cap', s.seat_cap, 'seats_left', public.webinar_seats_left('English'), 'registration_open', s.registration_open) END,
    'webinar_ta', (SELECT CASE WHEN t.published THEN jsonb_build_object(
      'title', t.title, 'date', t.webinar_date, 'start_time', t.start_time, 'details', t.details,
      'seat_cap', t.seat_cap, 'seats_left', public.webinar_seats_left('Tamil'), 'registration_open', t.registration_open) END
      FROM public.webinar_settings t WHERE t.id = 2),
    'banner', CASE WHEN s.banner_enabled THEN jsonb_build_object(
      'headline', s.banner_headline, 'text', s.banner_text, 'cta_label', s.banner_cta_label, 'cta_url', s.banner_cta_url, 'version', extract(epoch from s.updated_at)::bigint) END,
    'cohorts', jsonb_build_object('comm', jsonb_build_object('month', s.comm_cohort_month, 'start_date', s.comm_cohort_start_date)),
    'pricing', (SELECT jsonb_object_agg(p.course, jsonb_build_object('value', p.value, 'fee', p.fee, 'reservation', p.reservation, 'balance_due_days', p.balance_due_days, 'accepts_coupons', p.accepts_coupons)) FROM public.course_pricing p)
  ) FROM public.webinar_settings s WHERE s.id = 1
$$;

CREATE OR REPLACE FUNCTION public.register_webinar(_date date, _name text, _phone text, _profile text, _source text, _language text, _sync_token text)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE digits text := right(regexp_replace(coalesce(_phone,''),'\D','','g'), 10); s public.webinar_settings;
  lang text := CASE WHEN _language = 'Tamil' THEN 'Tamil' ELSE 'English' END;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext('webinar-shared'));
  SELECT * INTO s FROM webinar_settings WHERE id = CASE WHEN lang = 'Tamil' THEN 2 ELSE 1 END;
  IF NOT FOUND OR NOT s.published OR NOT s.registration_open THEN RETURN 'closed'; END IF;
  IF _date IS DISTINCT FROM s.webinar_date OR length(trim(coalesce(_name,''))) < 2 OR length(digits) < 10
     OR _profile NOT IN ('Student','Working Professional','Already working in UI/UX or Design','Working in another field & exploring UI/UX') THEN
    RETURN 'invalid';
  END IF;
  IF EXISTS (SELECT 1 FROM webinar_registrations WHERE webinar_date = s.webinar_date AND right(regexp_replace(phone,'\D','','g'),10) = digits) THEN RETURN 'ok'; END IF;
  IF public.webinar_seats_left(lang) <= 0 THEN RETURN 'full'; END IF;
  INSERT INTO webinar_registrations(webinar_date, name, phone, profile, source, ad_language, sync_token)
  VALUES (s.webinar_date, trim(_name), '+91' || digits, _profile, _source, lang, _sync_token);
  RETURN 'ok';
END $$;
REVOKE EXECUTE ON FUNCTION public.public_site_settings() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.register_webinar(date, text, text, text, text, text, text) FROM PUBLIC, anon, authenticated;