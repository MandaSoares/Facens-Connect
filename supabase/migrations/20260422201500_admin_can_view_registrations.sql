DROP POLICY IF EXISTS "Admins can view all registrations" ON public.event_registrations;

CREATE POLICY "Admins can view all registrations"
ON public.event_registrations
FOR SELECT
USING (
  public.is_admin_user(auth.uid())
  OR public.is_master_admin_email()
);

CREATE OR REPLACE FUNCTION public.get_event_registrations_admin(_event_id uuid)
RETURNS TABLE (
  id uuid,
  user_id uuid,
  registered_at timestamptz,
  display_name text,
  email text,
  course text,
  ra text
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
BEGIN
  IF NOT (public.is_admin_user() OR public.is_master_admin_email()) THEN
    RAISE EXCEPTION 'not_admin';
  END IF;

  RETURN QUERY
  SELECT
    r.id,
    r.user_id,
    r.registered_at,
    p.display_name,
    u.email,
    p.course,
    p.ra
  FROM public.event_registrations r
  LEFT JOIN public.profiles p ON p.user_id = r.user_id
  LEFT JOIN auth.users u ON u.id = r.user_id
  WHERE r.event_id::text = _event_id::text
  ORDER BY r.registered_at ASC;
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_event_registrations_admin(uuid) TO authenticated;
