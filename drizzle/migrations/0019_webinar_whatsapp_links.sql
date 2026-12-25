ALTER TABLE public.webinar_settings ADD COLUMN IF NOT EXISTS whatsapp_url text NOT NULL DEFAULT '';
UPDATE public.webinar_settings SET whatsapp_url = CASE WHEN id = 2 THEN 'https://chat.whatsapp.com/Csr0k9BDMzmKw8Xs4xaNf5' ELSE 'https://chat.whatsapp.com/F17A3ZKoxauCR4JItvUgfq' END WHERE whatsapp_url = '';
ALTER TABLE public.webinar_settings ADD CONSTRAINT webinar_settings_whatsapp_url_check CHECK (whatsapp_url = '' OR whatsapp_url ~ '^https://chat\.whatsapp\.com/[A-Za-z0-9]+$');

CREATE OR REPLACE FUNCTION public.public_site_settings()
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT jsonb_build_object(
    'webinar', CASE WHEN s.published THEN jsonb_build_object(
      'title', s.title, 'date', s.webinar_date, 'start_time', s.start_time, 'details', s.details,
      'seat_cap', s.seat_cap, 'seats_left', public.webinar_seats_left('English'), 'registration_open', s.registration_open) END,
    'webinar_ta', (SELECT CASE WHEN t.published THEN jsonb_build_object(
      'title', t.title, 'date', t.webinar_date, 'start_time', t.start_time, 'details', t.details,
      'seat_cap', t.seat_cap, 'seats_left', public.webinar_seats_left('Tamil'), 'registration_open', t.registration_open) END
      FROM public.webinar_settings t WHERE t.id = 2),
    'whatsapp', jsonb_build_object('English', nullif(s.whatsapp_url, ''), 'Tamil', (SELECT nullif(t.whatsapp_url, '') FROM public.webinar_settings t WHERE t.id = 2)),
    'banner', CASE WHEN s.banner_enabled THEN jsonb_build_object(
      'headline', s.banner_headline, 'text', s.banner_text, 'cta_label', s.banner_cta_label, 'cta_url', s.banner_cta_url, 'version', extract(epoch from s.updated_at)::bigint) END,
    'cohorts', jsonb_build_object('comm', jsonb_build_object('month', s.comm_cohort_month, 'start_date', s.comm_cohort_start_date)),
    'pricing', (SELECT jsonb_object_agg(p.course, jsonb_build_object('value', p.value, 'fee', p.fee, 'reservation', p.reservation, 'balance_due_days', p.balance_due_days, 'accepts_coupons', p.accepts_coupons)) FROM public.course_pricing p)
  ) FROM public.webinar_settings s WHERE s.id = 1
$function$;