UPDATE public.profiles p
SET
  display_name = COALESCE(NULLIF(p.display_name, ''), NULLIF(au.raw_user_meta_data->>'display_name', ''), au.email),
  course = COALESCE(NULLIF(p.course, ''), NULLIF(au.raw_user_meta_data->>'course', '')),
  ra = COALESCE(NULLIF(p.ra, ''), NULLIF(au.raw_user_meta_data->>'ra', ''))
FROM auth.users au
WHERE au.id = p.user_id;

CREATE OR REPLACE FUNCTION public.validate_event_registration()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _account_type text;
  _event_record public.events%ROWTYPE;
  _event_id_uuid uuid;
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

  _event_id_uuid := NEW.event_id::uuid;

  SELECT *
    INTO _event_record
  FROM public.events
  WHERE id = _event_id_uuid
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

  INSERT INTO public.profiles (user_id, display_name, course, ra, account_type)
  SELECT
    au.id,
    COALESCE(NULLIF(p.display_name, ''), NULLIF(au.raw_user_meta_data->>'display_name', ''), au.email),
    COALESCE(NULLIF(p.course, ''), NULLIF(au.raw_user_meta_data->>'course', '')),
    COALESCE(NULLIF(p.ra, ''), NULLIF(au.raw_user_meta_data->>'ra', '')),
    COALESCE(NULLIF(p.account_type, ''), NULLIF(au.raw_user_meta_data->>'account_type', ''), 'student')
  FROM auth.users au
  LEFT JOIN public.profiles p ON p.user_id = au.id
  WHERE au.id = _user_id
  ON CONFLICT (user_id) DO UPDATE
  SET
    display_name = COALESCE(NULLIF(profiles.display_name, ''), EXCLUDED.display_name),
    course = COALESCE(NULLIF(profiles.course, ''), EXCLUDED.course),
    ra = COALESCE(NULLIF(profiles.ra, ''), EXCLUDED.ra),
    account_type = COALESCE(NULLIF(profiles.account_type, ''), EXCLUDED.account_type);

  IF EXISTS (
    SELECT 1
    FROM public.event_registrations
    WHERE user_id = _user_id
      AND event_id::text = _event_id::text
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