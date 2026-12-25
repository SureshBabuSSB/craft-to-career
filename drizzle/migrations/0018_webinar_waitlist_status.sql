ALTER TABLE public.webinar_registrations ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'Registered';
ALTER TABLE public.webinar_registrations ADD CONSTRAINT webinar_registrations_status_check CHECK (status IN ('Registered','Interested - Next Webinar'));

CREATE OR REPLACE FUNCTION public.webinar_seats_left(_language text DEFAULT 'English'::text)
 RETURNS integer LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $function$
  SELECT greatest(s.seat_cap - s.offline_registered - greatest((
    SELECT count(*)::int FROM public.webinar_registrations r
    WHERE r.webinar_date = s.webinar_date AND r.status = 'Registered' AND (CASE WHEN r.ad_language = 'Tamil' THEN 2 ELSE 1 END) = s.id
  ) + s.online_adjustment, 0), 0)
  FROM public.webinar_settings s WHERE s.id = CASE WHEN _language = 'Tamil' THEN 2 ELSE 1 END
$function$;

CREATE OR REPLACE FUNCTION public.webinar_seats_taken(_date date)
 RETURNS integer LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $function$
  SELECT count(*)::int FROM public.webinar_registrations WHERE webinar_date = _date AND status = 'Registered'
$function$;

CREATE OR REPLACE FUNCTION public.register_webinar(_date date, _name text, _phone text, _profile text, _source text, _language text, _sync_token text)
 RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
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
  IF EXISTS (SELECT 1 FROM webinar_registrations WHERE webinar_date = s.webinar_date AND status = 'Registered' AND right(regexp_replace(phone,'\D','','g'),10) = digits) THEN RETURN 'ok'; END IF;
  IF public.webinar_seats_left(lang) <= 0 THEN RETURN 'full'; END IF;
  INSERT INTO webinar_registrations(webinar_date, name, phone, profile, source, ad_language, sync_token, status)
  VALUES (s.webinar_date, trim(_name), '+91' || digits, _profile, _source, lang, _sync_token, 'Registered');
  RETURN 'ok';
END $function$;

CREATE OR REPLACE FUNCTION public.register_webinar_interest(_date date, _name text, _phone text, _profile text, _source text, _language text, _sync_token text)
 RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE digits text := right(regexp_replace(coalesce(_phone,''),'\D','','g'), 10); s public.webinar_settings;
  lang text := CASE WHEN _language = 'Tamil' THEN 'Tamil' ELSE 'English' END;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext('webinar-shared'));
  SELECT * INTO s FROM webinar_settings WHERE id = CASE WHEN lang = 'Tamil' THEN 2 ELSE 1 END;
  IF NOT FOUND OR NOT s.published THEN RETURN 'closed'; END IF;
  IF s.registration_open AND public.webinar_seats_left(lang) > 0 THEN RETURN 'open'; END IF;
  IF _date IS DISTINCT FROM s.webinar_date OR length(trim(coalesce(_name,''))) < 2 OR length(digits) < 10
     OR _profile NOT IN ('Student','Working Professional','Already working in UI/UX or Design','Working in another field & exploring UI/UX') THEN
    RETURN 'invalid';
  END IF;
  IF EXISTS (SELECT 1 FROM webinar_registrations WHERE webinar_date = s.webinar_date AND right(regexp_replace(phone,'\D','','g'),10) = digits AND coalesce(ad_language,'English') = lang) THEN RETURN 'ok'; END IF;
  INSERT INTO webinar_registrations(webinar_date, name, phone, profile, source, ad_language, sync_token, status)
  VALUES (s.webinar_date, trim(_name), '+91' || digits, _profile, _source, lang, _sync_token, 'Interested - Next Webinar');
  RETURN 'ok';
END $function$;

REVOKE ALL ON FUNCTION public.register_webinar_interest(date, text, text, text, text, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.register_webinar_interest(date, text, text, text, text, text, text) TO service_role;
REVOKE ALL ON FUNCTION public.register_webinar(date, text, text, text, text, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.register_webinar(date, text, text, text, text, text, text) TO service_role;