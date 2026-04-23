CREATE OR REPLACE FUNCTION public.save_event_admin(
  _event_id uuid,
  _title text,
  _description text,
  _date date,
  _time time,
  _location text,
  _category text,
  _image text,
  _organizer text,
  _spots integer,
  _spots_remaining integer,
  _is_featured boolean
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _caller_is_admin boolean := public.has_role(auth.uid(), 'admin'::public.app_role) OR public.is_master_admin_email();
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'not_authenticated';
  END IF;

  IF NOT _caller_is_admin THEN
    RAISE EXCEPTION 'not_authorized';
  END IF;

  INSERT INTO public.events (
    id,
    title,
    description,
    date,
    time,
    location,
    category,
    image,
    organizer,
    spots,
    spots_remaining,
    is_featured,
    created_by
  )
  VALUES (
    _event_id,
    _title,
    COALESCE(NULLIF(_description, ''), 'Sem descricao detalhada no momento.'),
    _date,
    _time,
    _location,
    _category,
    COALESCE(_image, ''),
    COALESCE(_organizer, ''),
    _spots,
    _spots_remaining,
    _is_featured,
    auth.uid()
  )
  ON CONFLICT (id) DO UPDATE
  SET title = EXCLUDED.title,
      description = EXCLUDED.description,
      date = EXCLUDED.date,
      time = EXCLUDED.time,
      location = EXCLUDED.location,
      category = EXCLUDED.category,
      image = EXCLUDED.image,
      organizer = EXCLUDED.organizer,
      spots = EXCLUDED.spots,
      spots_remaining = EXCLUDED.spots_remaining,
      is_featured = EXCLUDED.is_featured;

  RETURN _event_id;
END;
$$;

GRANT EXECUTE ON FUNCTION public.save_event_admin(
  uuid,
  text,
  text,
  date,
  time,
  text,
  text,
  text,
  text,
  integer,
  integer,
  boolean
) TO authenticated;