-- Permite sincronizar eventos seed para inscricao sem depender de INSERT direto na tabela events pelo cliente.
-- A funcao roda com SECURITY DEFINER e pode ser chamada por usuarios autenticados.
CREATE OR REPLACE FUNCTION public.ensure_seed_event_for_registration(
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
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _user_id uuid := auth.uid();
BEGIN
  IF _user_id IS NULL THEN
    RAISE EXCEPTION 'not_authenticated';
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
    is_featured
  )
  VALUES (
    _event_id,
    _title,
    _description,
    _date,
    _time,
    _location,
    _category,
    _image,
    _organizer,
    _spots,
    _spots_remaining,
    _is_featured
  )
  ON CONFLICT (id) DO UPDATE
  SET
    title = EXCLUDED.title,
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

  RETURN jsonb_build_object('status', 'ok');
END;
$$;

GRANT EXECUTE ON FUNCTION public.ensure_seed_event_for_registration(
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
