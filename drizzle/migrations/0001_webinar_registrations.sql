CREATE TABLE public.webinar_registrations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  webinar_date date NOT NULL,
  name text NOT NULL,
  email text NOT NULL,
  phone text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (webinar_date, email)
);
GRANT SELECT ON public.webinar_registrations TO authenticated;
GRANT ALL ON public.webinar_registrations TO service_role;
ALTER TABLE public.webinar_registrations ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins view registrations" ON public.webinar_registrations FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));

CREATE OR REPLACE FUNCTION public.webinar_seats_taken(_date date)
RETURNS integer LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT count(*)::int FROM public.webinar_registrations WHERE webinar_date = _date
$$;

CREATE OR REPLACE FUNCTION public.register_webinar(_date date, _name text, _email text, _phone text)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE taken int;
BEGIN
  IF length(trim(_name)) < 2 OR _email !~* '^[^@\s]+@[^@\s]+\.[^@\s]+$' OR length(regexp_replace(_phone,'\D','','g')) < 10 THEN RETURN 'invalid'; END IF;
  PERFORM pg_advisory_xact_lock(hashtext('webinar' || _date::text));
  IF EXISTS (SELECT 1 FROM webinar_registrations WHERE webinar_date=_date AND lower(email)=lower(trim(_email))) THEN RETURN 'duplicate'; END IF;
  SELECT count(*) INTO taken FROM webinar_registrations WHERE webinar_date=_date;
  IF taken >= 30 THEN RETURN 'full'; END IF;
  INSERT INTO webinar_registrations(webinar_date,name,email,phone) VALUES (_date, trim(_name), lower(trim(_email)), trim(_phone));
  RETURN 'ok';
END $$;
GRANT EXECUTE ON FUNCTION public.webinar_seats_taken(date), public.register_webinar(date,text,text,text) TO anon, authenticated;