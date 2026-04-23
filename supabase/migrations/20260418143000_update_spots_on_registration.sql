-- Fix event registration functions to properly update spots_remaining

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

  -- Decrement spots_remaining when user registers
  UPDATE public.events
  SET spots_remaining = spots_remaining - 1
  WHERE id = _event_id;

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
    AND event_id::text = _event_id::text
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

  -- Increment spots_remaining when user cancels registration
  UPDATE public.events
  SET spots_remaining = spots_remaining + 1
  WHERE id = _event_id;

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
