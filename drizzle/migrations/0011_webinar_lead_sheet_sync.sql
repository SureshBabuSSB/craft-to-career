ALTER TABLE public.webinar_registrations
  ADD COLUMN IF NOT EXISTS source text,
  ADD COLUMN IF NOT EXISTS ad_language text,
  ADD COLUMN IF NOT EXISTS sheet_synced_at timestamptz;