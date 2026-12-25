CREATE TABLE public.enrollment_welcome_emails (
 enrollment_id uuid PRIMARY KEY REFERENCES public.enrollments(id) ON DELETE CASCADE,
 status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','sending','sent','failed','uncertain','skipped')),
 message_id text,
 last_error text,
 updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.enrollment_welcome_emails TO service_role;
REVOKE ALL ON public.enrollment_welcome_emails FROM anon, authenticated;
ALTER TABLE public.enrollment_welcome_emails ENABLE ROW LEVEL SECURITY;
INSERT INTO public.enrollment_welcome_emails(enrollment_id,status)
SELECT id,'skipped' FROM public.enrollments WHERE amount_paid > 0 ON CONFLICT DO NOTHING;
CREATE FUNCTION public.claim_enrollment_welcome(_enrollment_id uuid) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE claimed uuid;
BEGIN
 INSERT INTO public.enrollment_welcome_emails(enrollment_id) VALUES (_enrollment_id) ON CONFLICT DO NOTHING;
 UPDATE public.enrollment_welcome_emails SET status='sending',updated_at=now(),last_error=null
 WHERE enrollment_id=_enrollment_id AND status IN ('pending','failed') RETURNING enrollment_id INTO claimed;
 RETURN claimed IS NOT NULL;
END;
$$;
REVOKE ALL ON FUNCTION public.claim_enrollment_welcome(uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.claim_enrollment_welcome(uuid) TO service_role;