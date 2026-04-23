
-- Trigger to decrement spots on registration
CREATE TRIGGER trg_decrement_spots
AFTER INSERT ON public.event_registrations
FOR EACH ROW
EXECUTE FUNCTION public.decrement_spots_on_register();

-- Trigger to increment spots on unregistration
CREATE TRIGGER trg_increment_spots
AFTER DELETE ON public.event_registrations
FOR EACH ROW
EXECUTE FUNCTION public.increment_spots_on_unregister();
