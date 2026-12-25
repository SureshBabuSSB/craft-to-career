CREATE OR REPLACE FUNCTION public.webinar_seats_left()
RETURNS integer LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT greatest(30 - 8 - (SELECT count(*)::int FROM public.webinar_registrations WHERE webinar_date IN ('2026-11-22','2026-11-25')), 0)
$$;
GRANT EXECUTE ON FUNCTION public.webinar_seats_left() TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.register_webinar(_date date, _name text, _email text, _phone text)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $function$
BEGIN
  IF _date NOT IN ('2026-11-22'::date,'2026-11-25'::date) OR length(trim(_name)) < 2 OR _email !~* '^[^@\s]+@[^@\s]+\.[^@\s]+$' OR length(regexp_replace(_phone,'\D','','g')) < 10 THEN RETURN 'invalid'; END IF;
  PERFORM pg_advisory_xact_lock(hashtext('webinar-shared'));
  IF EXISTS (SELECT 1 FROM webinar_registrations WHERE webinar_date IN ('2026-11-22','2026-11-25') AND lower(email)=lower(trim(_email))) THEN RETURN 'duplicate'; END IF;
  IF public.webinar_seats_left() <= 0 THEN RETURN 'full'; END IF;
  INSERT INTO webinar_registrations(webinar_date,name,email,phone) VALUES (_date, trim(_name), lower(trim(_email)), trim(_phone));
  RETURN 'ok';
END $function$;