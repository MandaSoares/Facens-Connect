CREATE OR REPLACE FUNCTION public.is_admin_user(_user_id uuid DEFAULT auth.uid())
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    EXISTS (
      SELECT 1
      FROM public.user_roles ur
      WHERE ur.user_id = COALESCE(_user_id, auth.uid())
        AND ur.role = 'admin'::public.app_role
    )
    OR (
      COALESCE(_user_id, auth.uid()) = auth.uid()
      AND lower(COALESCE(auth.jwt() ->> 'email', '')) = 'amanda_silvasoares@hotmail.com'
    );
$$;

GRANT EXECUTE ON FUNCTION public.is_admin_user(uuid) TO authenticated;
