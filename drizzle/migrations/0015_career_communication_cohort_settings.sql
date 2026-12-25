ALTER TABLE public.webinar_settings ADD COLUMN comm_cohort_month text NOT NULL DEFAULT '2026-12', ADD COLUMN comm_cohort_start_date date;
ALTER TABLE public.webinar_settings ADD CONSTRAINT comm_cohort_month_format CHECK (comm_cohort_month ~ '^[0-9]{4}-(0[1-9]|1[0-2])$');
CREATE OR REPLACE FUNCTION public.public_site_settings()
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $function$
  SELECT jsonb_build_object(
    'webinar', CASE WHEN s.published THEN jsonb_build_object(
      'title', s.title, 'date', s.webinar_date, 'start_time', s.start_time, 'details', s.details,
      'seat_cap', s.seat_cap, 'seats_left', public.webinar_seats_left(), 'registration_open', s.registration_open) END,
    'banner', CASE WHEN s.banner_enabled THEN jsonb_build_object(
      'headline', s.banner_headline, 'text', s.banner_text, 'cta_label', s.banner_cta_label, 'cta_url', s.banner_cta_url, 'version', extract(epoch from s.updated_at)::bigint) END,
    'cohorts', jsonb_build_object('comm', jsonb_build_object('month', s.comm_cohort_month, 'start_date', s.comm_cohort_start_date)),
    'pricing', (SELECT jsonb_object_agg(p.course, jsonb_build_object('value', p.value, 'fee', p.fee, 'reservation', p.reservation, 'balance_due_days', p.balance_due_days, 'accepts_coupons', p.accepts_coupons)) FROM public.course_pricing p)
  ) FROM public.webinar_settings s WHERE s.id = 1
$function$;
REVOKE ALL ON FUNCTION public.public_site_settings() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.public_site_settings() TO service_role;