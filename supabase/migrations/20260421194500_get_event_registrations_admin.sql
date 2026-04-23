CREATE OR REPLACE FUNCTION public.get_event_registrations_admin(_event_id uuid)
RETURNS TABLE (
  user_id uuid,
  display_name text,
  email text,
  course text
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
BEGIN
  IF NOT public.is_admin_user() THEN
    RAISE EXCEPTION 'not_admin';
  END IF;

  RETURN QUERY
  SELECT
    r.user_id,
    p.display_name,
    u.email,
    p.course
  FROM public.event_registrations r
  LEFT JOIN public.profiles p ON p.user_id = r.user_id
  LEFT JOIN auth.users u ON u.id = r.user_id
  WHERE r.event_id = _event_id
  ORDER BY r.registered_at ASC;
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_event_registrations_admin(uuid) TO authenticated;