ALTER TABLE public.webinar_registrations ADD COLUMN IF NOT EXISTS greeting_sent_at timestamptz, ADD COLUMN IF NOT EXISTS meet_sent_at timestamptz, ADD COLUMN IF NOT EXISTS email_error text;

DROP FUNCTION IF EXISTS public.register_webinar(date, text, text, text, text, text, text);
DROP FUNCTION IF EXISTS public.register_webinar_interest(date, text, text, text, text, text, text);

CREATE FUNCTION public.register_webinar(_date date, _name text, _phone text, _profile text, _source text, _language text, _sync_token text, _email text DEFAULT NULL)
 RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE digits text := right(regexp_replace(coalesce(_phone,''),'\D','','g'), 10); s public.webinar_settings;
  lang text := CASE WHEN _language = 'Tamil' THEN 'Tamil' ELSE 'English' END;
  mail text := nullif(lower(trim(coalesce(_email,''))), '');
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
  IF public.webinar_seats_left(lang) <= 0 THEN RETURN 'full'; END IF;
  INSERT INTO webinar_registrations(webinar_date, name, phone, email, profile, source, ad_language, sync_token, status)
  VALUES (s.webinar_date, trim(_name), '+91' || digits, mail, _profile, _source, lang, _sync_token, 'Registered');
  RETURN 'ok';
END $function$;

CREATE FUNCTION public.register_webinar_interest(_date date, _name text, _phone text, _profile text, _source text, _language text, _sync_token text, _email text DEFAULT NULL)
 RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE digits text := right(regexp_replace(coalesce(_phone,''),'\D','','g'), 10); s public.webinar_settings;
  lang text := CASE WHEN _language = 'Tamil' THEN 'Tamil' ELSE 'English' END;
  mail text := nullif(lower(trim(coalesce(_email,''))), '');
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
  INSERT INTO webinar_registrations(webinar_date, name, phone, email, profile, source, ad_language, sync_token, status)
  VALUES (s.webinar_date, trim(_name), '+91' || digits, mail, _profile, _source, lang, _sync_token, 'Interested - Next Webinar');
  RETURN 'ok';
END $function$;

REVOKE ALL ON FUNCTION public.register_webinar(date, text, text, text, text, text, text, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.register_webinar_interest(date, text, text, text, text, text, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.register_webinar(date, text, text, text, text, text, text, text) TO service_role;
GRANT EXECUTE ON FUNCTION public.register_webinar_interest(date, text, text, text, text, text, text, text) TO service_role;