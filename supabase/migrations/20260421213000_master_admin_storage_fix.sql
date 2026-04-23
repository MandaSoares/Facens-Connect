CREATE OR REPLACE FUNCTION public.is_master_admin_email()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT lower(COALESCE(auth.jwt() ->> 'email', '')) = 'amanda_silvasoares@hotmail.com';
$$;

GRANT EXECUTE ON FUNCTION public.is_master_admin_email() TO authenticated;

INSERT INTO public.user_roles (user_id, role)
SELECT id, 'admin'::public.app_role
FROM auth.users
WHERE lower(email) = 'amanda_silvasoares@hotmail.com'
ON CONFLICT (user_id, role) DO NOTHING;

DROP POLICY IF EXISTS "Admins can upload event images" ON storage.objects;
CREATE POLICY "Admins can upload event images" ON storage.objects
  FOR INSERT TO authenticated WITH CHECK (
    bucket_id = 'event-images'
    AND (
      public.has_role(auth.uid(), 'admin'::public.app_role)
      OR public.is_master_admin_email()
    )
  );

DROP POLICY IF EXISTS "Admins can delete event images" ON storage.objects;
CREATE POLICY "Admins can delete event images" ON storage.objects
  FOR DELETE TO authenticated USING (
    bucket_id = 'event-images'
    AND (
      public.has_role(auth.uid(), 'admin'::public.app_role)
      OR public.is_master_admin_email()
    )
  );
