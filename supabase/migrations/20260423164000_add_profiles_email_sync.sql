ALTER TABLE public.profiles
ADD COLUMN IF NOT EXISTS email text;

UPDATE public.profiles p
SET email = COALESCE(NULLIF(p.email, ''), au.email)
FROM auth.users au
WHERE au.id = p.user_id
  AND (p.email IS NULL OR p.email = '');

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (user_id, display_name, email, course, ra, account_type)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'display_name', NEW.email),
    NEW.email,
    NEW.raw_user_meta_data->>'course',
    NEW.raw_user_meta_data->>'ra',
    COALESCE(NEW.raw_user_meta_data->>'account_type', 'student')
  )
  ON CONFLICT (user_id) DO UPDATE
  SET display_name = COALESCE(NULLIF(public.profiles.display_name, ''), EXCLUDED.display_name),
      email = COALESCE(NULLIF(public.profiles.email, ''), EXCLUDED.email),
      course = COALESCE(NULLIF(public.profiles.course, ''), EXCLUDED.course),
      ra = COALESCE(NULLIF(public.profiles.ra, ''), EXCLUDED.ra),
      account_type = COALESCE(NULLIF(public.profiles.account_type, ''), EXCLUDED.account_type),
      updated_at = now();

  RETURN NEW;
END;
$$;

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

  INSERT INTO public.profiles (user_id, display_name, email, course, ra, account_type)
  SELECT
    au.id,
    COALESCE(NULLIF(p.display_name, ''), NULLIF(au.raw_user_meta_data->>'display_name', ''), au.email),
    COALESCE(NULLIF(p.email, ''), au.email),
    COALESCE(NULLIF(p.course, ''), NULLIF(au.raw_user_meta_data->>'course', '')),
    COALESCE(NULLIF(p.ra, ''), NULLIF(au.raw_user_meta_data->>'ra', '')),
    COALESCE(NULLIF(p.account_type, ''), NULLIF(au.raw_user_meta_data->>'account_type', ''), 'student')
  FROM auth.users au
  LEFT JOIN public.profiles p ON p.user_id = au.id
  WHERE au.id = _user_id
  ON CONFLICT (user_id) DO UPDATE
  SET
    display_name = COALESCE(NULLIF(profiles.display_name, ''), EXCLUDED.display_name),
    email = COALESCE(NULLIF(profiles.email, ''), EXCLUDED.email),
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

GRANT EXECUTE ON FUNCTION public.register_for_event(uuid) TO authenticated;
