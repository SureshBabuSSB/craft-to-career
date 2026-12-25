ALTER TABLE public.webinar_settings ADD COLUMN online_adjustment integer NOT NULL DEFAULT 0;
CREATE OR REPLACE FUNCTION public.webinar_seats_left()
 RETURNS integer LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $$
  SELECT greatest(s.seat_cap - s.offline_registered - greatest((SELECT count(*)::int FROM public.webinar_registrations r WHERE r.webinar_date = s.webinar_date) + s.online_adjustment, 0), 0)
  FROM public.webinar_settings s WHERE s.id = 1
$$;
UPDATE public.webinar_settings SET banner_cta_url = '/#enroll' WHERE banner_cta_url = '/checkout?course=uiux';