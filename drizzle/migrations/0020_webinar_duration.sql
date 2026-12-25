ALTER TABLE public.webinar_settings ADD COLUMN IF NOT EXISTS core_duration text NOT NULL DEFAULT '45 Mins';
ALTER TABLE public.webinar_settings ADD COLUMN IF NOT EXISTS qa_duration text NOT NULL DEFAULT '15 Mins Q&A';
ALTER TABLE public.webinar_settings ADD CONSTRAINT webinar_settings_core_duration_check CHECK (length(btrim(core_duration)) BETWEEN 1 AND 40 AND length(qa_duration) <= 40);
ALTER FUNCTION public.public_site_settings() RENAME TO public_site_settings_base;
CREATE FUNCTION public.public_site_settings()
 RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $$
  SELECT public.public_site_settings_base() || jsonb_build_object('durations', jsonb_build_object(
    'English', (SELECT jsonb_build_object('core', core_duration, 'qa', qa_duration) FROM public.webinar_settings WHERE id = 1),
    'Tamil', (SELECT jsonb_build_object('core', core_duration, 'qa', qa_duration) FROM public.webinar_settings WHERE id = 2)))
$$;
REVOKE ALL ON FUNCTION public.public_site_settings() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.public_site_settings() TO service_role;