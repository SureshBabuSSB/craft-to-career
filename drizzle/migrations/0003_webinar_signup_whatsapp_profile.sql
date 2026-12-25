ALTER TABLE public.webinar_registrations ALTER COLUMN email DROP NOT NULL;
ALTER TABLE public.webinar_registrations ADD COLUMN IF NOT EXISTS profile text;

DROP FUNCTION IF EXISTS public.register_webinar(date, text, text, text);

CREATE FUNCTION public.register_webinar(_date date, _name text, _phone text, _profile text)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $function$
DECLARE digits text := right(regexp_replace(coalesce(_phone,''),'\D','','g'), 10);
BEGIN
  IF _date <> '2026-11-22'::date OR length(trim(coalesce(_name,''))) < 2 OR length(digits) < 10
     OR _profile NOT IN ('Student','Working Professional','Already working in UI/UX or Design','Working in another field & exploring UI/UX') THEN
    RETURN 'invalid';
  END IF;
  PERFORM pg_advisory_xact_lock(hashtext('webinar-shared'));
  IF EXISTS (SELECT 1 FROM webinar_registrations WHERE webinar_date IN ('2026-11-22','2026-11-25') AND right(regexp_replace(phone,'\D','','g'),10) = digits) THEN RETURN 'duplicate'; END IF;
  IF public.webinar_seats_left() <= 0 THEN RETURN 'full'; END IF;
  INSERT INTO webinar_registrations(webinar_date,name,phone,profile) VALUES (_date, trim(_name), '+91' || digits, _profile);
  RETURN 'ok';
END $function$;
GRANT EXECUTE ON FUNCTION public.register_webinar(date, text, text, text) TO anon, authenticated;