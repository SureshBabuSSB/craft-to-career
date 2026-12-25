ALTER TABLE public.webinar_settings ADD COLUMN banner_webinar_language text CHECK (banner_webinar_language IN ('English', 'Tamil'));
CREATE OR REPLACE FUNCTION public.public_site_settings()
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $function$
WITH settings AS (SELECT public.public_site_settings_base() AS value)
SELECT value || jsonb_build_object(
'durations', jsonb_build_object(
'English', (SELECT jsonb_build_object('core', core_duration, 'qa', qa_duration) FROM public.webinar_settings WHERE id = 1),
'Tamil', (SELECT jsonb_build_object('core', core_duration, 'qa', qa_duration) FROM public.webinar_settings WHERE id = 2)),
'banner', CASE WHEN value->'banner' IS NULL OR value->'banner' = 'null'::jsonb THEN 'null'::jsonb ELSE value->'banner' || jsonb_build_object('webinar_language', (SELECT banner_webinar_language FROM public.webinar_settings WHERE id = 1)) END)
FROM settings;
$function$;
REVOKE EXECUTE ON FUNCTION public.public_site_settings() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.public_site_settings() TO service_role;