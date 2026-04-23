CREATE TABLE IF NOT EXISTS public.deleted_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id uuid,
  event_fingerprint text NOT NULL UNIQUE,
  event_title text NOT NULL DEFAULT '',
  deleted_by uuid REFERENCES auth.users(id),
  deleted_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.deleted_events ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.is_master_admin_email()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM auth.users
    WHERE id = auth.uid()
      AND lower(email) = 'amanda_silvasoares@hotmail.com'
  ) OR lower(COALESCE(auth.jwt() ->> 'email', '')) = 'amanda_silvasoares@hotmail.com';
$$;

GRANT EXECUTE ON FUNCTION public.is_master_admin_email() TO authenticated;

DROP POLICY IF EXISTS "Admins can upload event images" ON storage.objects;
CREATE POLICY "Admins can upload event images" ON storage.objects
  FOR INSERT TO authenticated WITH CHECK (
    bucket_id = 'event-images'
    AND (
      public.has_role(auth.uid(), 'admin'::public.app_role)
      OR public.is_master_admin_email()
    )
  );

DROP POLICY IF EXISTS "Admins can update event images" ON storage.objects;
CREATE POLICY "Admins can update event images" ON storage.objects
  FOR UPDATE TO authenticated
  USING (
    bucket_id = 'event-images'
    AND (
      public.has_role(auth.uid(), 'admin'::public.app_role)
      OR public.is_master_admin_email()
    )
  )
  WITH CHECK (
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

DROP POLICY IF EXISTS "Deleted events are viewable by everyone" ON public.deleted_events;
CREATE POLICY "Deleted events are viewable by everyone" ON public.deleted_events
  FOR SELECT TO public
  USING (true);

DROP POLICY IF EXISTS "Admins can insert deleted events" ON public.deleted_events;
CREATE POLICY "Admins can insert deleted events" ON public.deleted_events
  FOR INSERT TO authenticated
  WITH CHECK (
    public.has_role(auth.uid(), 'admin'::public.app_role)
    OR public.is_master_admin_email()
  );