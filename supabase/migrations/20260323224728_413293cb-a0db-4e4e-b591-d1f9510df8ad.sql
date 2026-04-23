
-- Trigger to decrement spots_remaining on registration insert
CREATE OR REPLACE FUNCTION public.decrement_spots_on_register()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = 'public'
AS $$
BEGIN
  UPDATE public.events
  SET spots_remaining = spots_remaining - 1
  WHERE id = NEW.event_id::uuid AND spots_remaining > 0;
  RETURN NEW;
END;
$$;

CREATE TRIGGER on_registration_insert
  AFTER INSERT ON public.event_registrations
  FOR EACH ROW
  EXECUTE FUNCTION public.decrement_spots_on_register();

-- Trigger to increment spots_remaining on registration delete
CREATE OR REPLACE FUNCTION public.increment_spots_on_unregister()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = 'public'
AS $$
BEGIN
  UPDATE public.events
  SET spots_remaining = spots_remaining + 1
  WHERE id = OLD.event_id::uuid;
  RETURN OLD;
END;
$$;

CREATE TRIGGER on_registration_delete
  AFTER DELETE ON public.event_registrations
  FOR EACH ROW
  EXECUTE FUNCTION public.increment_spots_on_unregister();

-- Allow admins to read all registrations
CREATE POLICY "Admins can view all registrations"
  ON public.event_registrations
  FOR SELECT
  TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role));
