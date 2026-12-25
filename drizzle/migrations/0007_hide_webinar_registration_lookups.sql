CREATE OR REPLACE FUNCTION public.register_webinar(_date date, _name text, _phone text, _profile text)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE digits text := right(regexp_replace(coalesce(_phone,''),'\D','','g'), 10); s public.webinar_settings;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext('webinar-shared'));
  SELECT * INTO s FROM webinar_settings WHERE id = 1;
  IF NOT FOUND OR NOT s.published OR NOT s.registration_open THEN RETURN 'closed'; END IF;
  IF _date IS DISTINCT FROM s.webinar_date OR length(trim(coalesce(_name,''))) < 2 OR length(digits) < 10
     OR _profile NOT IN ('Student','Working Professional','Already working in UI/UX or Design','Working in another field & exploring UI/UX') THEN
    RETURN 'invalid';
  END IF;
  -- An existing sign-up gets the same answer as a new one, so nobody can test whether a number registered.
  IF EXISTS (SELECT 1 FROM webinar_registrations WHERE webinar_date = s.webinar_date AND right(regexp_replace(phone,'\D','','g'),10) = digits) THEN RETURN 'ok'; END IF;
  IF public.webinar_seats_left() <= 0 THEN RETURN 'full'; END IF;
  INSERT INTO webinar_registrations(webinar_date,name,phone,profile) VALUES (s.webinar_date, trim(_name), '+91' || digits, _profile);
  RETURN 'ok';
END $function$;

REVOKE EXECUTE ON FUNCTION public.webinar_seats_taken(date) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.webinar_seats_taken(date) TO service_role;