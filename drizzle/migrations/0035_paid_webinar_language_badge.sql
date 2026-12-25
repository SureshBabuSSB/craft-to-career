ALTER TABLE public.paid_webinar_settings
  ADD COLUMN IF NOT EXISTS language_badge_label text NOT NULL DEFAULT '';

UPDATE public.paid_webinar_settings
SET language_badge_label = CASE WHEN track = 'tamil' THEN 'Live in Tamil' ELSE 'Live in English' END
WHERE language_badge_label = '';