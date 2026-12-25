REVOKE EXECUTE ON FUNCTION public.webinar_seats_left() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.webinar_seats_left() TO service_role;
REVOKE EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) TO authenticated, service_role;