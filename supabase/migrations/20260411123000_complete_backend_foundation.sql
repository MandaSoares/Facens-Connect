-- FACENS Connect complete backend foundation
-- App-ready persistence for profiles, registrations and notification preferences

ALTER TABLE public.profiles
ADD COLUMN IF NOT EXISTS account_type text NOT NULL DEFAULT 'student';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'profiles_account_type_check'
  ) THEN
    ALTER TABLE public.profiles
    ADD CONSTRAINT profiles_account_type_check
    CHECK (account_type IN ('student', 'staff'));
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS public.notification_preferences (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  event_id uuid NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
  enabled boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, event_id)
);

ALTER TABLE public.notification_preferences ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view their notification preferences" ON public.notification_preferences;
CREATE POLICY "Users can view their notification preferences"
ON public.notification_preferences
FOR SELECT
USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can insert their notification preferences" ON public.notification_preferences;
CREATE POLICY "Users can insert their notification preferences"
ON public.notification_preferences
FOR INSERT
WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can update their notification preferences" ON public.notification_preferences;
CREATE POLICY "Users can update their notification preferences"
ON public.notification_preferences
FOR UPDATE
USING (auth.uid() = user_id)
WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can delete their notification preferences" ON public.notification_preferences;
CREATE POLICY "Users can delete their notification preferences"
ON public.notification_preferences
FOR DELETE
USING (auth.uid() = user_id);

CREATE INDEX IF NOT EXISTS idx_events_date_time
  ON public.events (date, time);

CREATE INDEX IF NOT EXISTS idx_event_registrations_user_event
  ON public.event_registrations (user_id, event_id);

CREATE INDEX IF NOT EXISTS idx_notification_preferences_user_enabled
  ON public.notification_preferences (user_id, enabled);

CREATE OR REPLACE FUNCTION public.update_timestamp_column()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS update_notification_preferences_updated_at ON public.notification_preferences;
CREATE TRIGGER update_notification_preferences_updated_at
BEFORE UPDATE ON public.notification_preferences
FOR EACH ROW
EXECUTE FUNCTION public.update_timestamp_column();

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (user_id, display_name, course, ra, account_type)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'display_name', NEW.email),
    NEW.raw_user_meta_data->>'course',
    NEW.raw_user_meta_data->>'ra',
    COALESCE(NEW.raw_user_meta_data->>'account_type', 'student')
  )
  ON CONFLICT (user_id) DO UPDATE
  SET display_name = EXCLUDED.display_name,
      course = EXCLUDED.course,
      ra = EXCLUDED.ra,
      account_type = EXCLUDED.account_type,
      updated_at = now();

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
AFTER INSERT ON auth.users
FOR EACH ROW
EXECUTE FUNCTION public.handle_new_user();

CREATE OR REPLACE FUNCTION public.is_admin_user(_user_id uuid DEFAULT auth.uid())
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_roles
    WHERE user_id = COALESCE(_user_id, auth.uid())
      AND role = 'admin'::public.app_role
  );
$$;

CREATE OR REPLACE FUNCTION public.validate_event_registration()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _account_type text;
  _event_record public.events%ROWTYPE;
BEGIN
  IF NEW.user_id IS NULL THEN
    RAISE EXCEPTION 'not_authenticated';
  END IF;

  IF auth.uid() IS NOT NULL AND NEW.user_id <> auth.uid() THEN
    RAISE EXCEPTION 'cannot_manage_another_user_registration';
  END IF;

  SELECT account_type
    INTO _account_type
  FROM public.profiles
  WHERE user_id = NEW.user_id;

  IF COALESCE(_account_type, 'student') <> 'student' THEN
    RAISE EXCEPTION 'only_students_can_register';
  END IF;

  IF public.is_admin_user(NEW.user_id) THEN
    RAISE EXCEPTION 'admins_cannot_register';
  END IF;

  SELECT *
    INTO _event_record
  FROM public.events
  WHERE id = NEW.event_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'event_not_found';
  END IF;

  IF _event_record.spots_remaining <= 0 THEN
    RAISE EXCEPTION 'event_full';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_validate_registration ON public.event_registrations;
CREATE TRIGGER trg_validate_registration
BEFORE INSERT ON public.event_registrations
FOR EACH ROW
EXECUTE FUNCTION public.validate_event_registration();

DROP POLICY IF EXISTS "Users can register for events" ON public.event_registrations;
DROP POLICY IF EXISTS "Students can register for events" ON public.event_registrations;
CREATE POLICY "Students can register for events"
ON public.event_registrations
FOR INSERT
WITH CHECK (
  auth.uid() = user_id
  AND EXISTS (
    SELECT 1
    FROM public.profiles
    WHERE profiles.user_id = auth.uid()
      AND profiles.account_type = 'student'
  )
  AND NOT public.is_admin_user(auth.uid())
);

DROP POLICY IF EXISTS "Users can cancel their registrations" ON public.event_registrations;
DROP POLICY IF EXISTS "Students can cancel their registrations" ON public.event_registrations;
CREATE POLICY "Students can cancel their registrations"
ON public.event_registrations
FOR DELETE
USING (auth.uid() = user_id);

CREATE OR REPLACE FUNCTION public.register_for_event(_event_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _user_id uuid := auth.uid();
  _spots_remaining integer;
BEGIN
  IF _user_id IS NULL THEN
    RAISE EXCEPTION 'not_authenticated';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.event_registrations
    WHERE user_id = _user_id
      AND event_id = _event_id
  ) THEN
    SELECT spots_remaining INTO _spots_remaining
    FROM public.events
    WHERE id = _event_id;

    RETURN jsonb_build_object(
      'status', 'already_registered',
      'spots_remaining', COALESCE(_spots_remaining, 0)
    );
  END IF;

  INSERT INTO public.event_registrations (user_id, event_id)
  VALUES (_user_id, _event_id);

  INSERT INTO public.notification_preferences (user_id, event_id, enabled)
  VALUES (_user_id, _event_id, true)
  ON CONFLICT (user_id, event_id) DO UPDATE
  SET enabled = true,
      updated_at = now();

  SELECT spots_remaining INTO _spots_remaining
  FROM public.events
  WHERE id = _event_id;

  RETURN jsonb_build_object(
    'status', 'registered',
    'spots_remaining', COALESCE(_spots_remaining, 0)
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.cancel_event_registration(_event_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _user_id uuid := auth.uid();
  _deleted_id uuid;
  _spots_remaining integer;
BEGIN
  IF _user_id IS NULL THEN
    RAISE EXCEPTION 'not_authenticated';
  END IF;

  DELETE FROM public.event_registrations
  WHERE user_id = _user_id
    AND event_id = _event_id
  RETURNING id INTO _deleted_id;

  IF _deleted_id IS NULL THEN
    SELECT spots_remaining INTO _spots_remaining
    FROM public.events
    WHERE id = _event_id;

    RETURN jsonb_build_object(
      'status', 'not_registered',
      'spots_remaining', COALESCE(_spots_remaining, 0)
    );
  END IF;

  INSERT INTO public.notification_preferences (user_id, event_id, enabled)
  VALUES (_user_id, _event_id, false)
  ON CONFLICT (user_id, event_id) DO UPDATE
  SET enabled = false,
      updated_at = now();

  SELECT spots_remaining INTO _spots_remaining
  FROM public.events
  WHERE id = _event_id;

  RETURN jsonb_build_object(
    'status', 'cancelled',
    'spots_remaining', COALESCE(_spots_remaining, 0)
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.is_admin_user(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.register_for_event(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.cancel_event_registration(uuid) TO authenticated;
