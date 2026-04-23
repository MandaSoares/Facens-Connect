-- Track push sends to avoid duplicate event-start notifications
CREATE TABLE IF NOT EXISTS public.push_notification_deliveries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  event_id uuid NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
  token text NOT NULL,
  notification_type text NOT NULL DEFAULT 'event_start',
  sent_at timestamptz NOT NULL DEFAULT now(),
  status text NOT NULL DEFAULT 'queued',
  response_body jsonb,
  UNIQUE (user_id, event_id, notification_type)
);

CREATE INDEX IF NOT EXISTS idx_push_notification_deliveries_event
  ON public.push_notification_deliveries(event_id, sent_at DESC);

CREATE INDEX IF NOT EXISTS idx_push_notification_deliveries_user
  ON public.push_notification_deliveries(user_id, sent_at DESC);

ALTER TABLE public.push_notification_deliveries ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view their own push deliveries" ON public.push_notification_deliveries;
CREATE POLICY "Users can view their own push deliveries"
ON public.push_notification_deliveries
FOR SELECT
USING (auth.uid() = user_id);

CREATE OR REPLACE FUNCTION public.get_due_event_start_push(_window_minutes integer DEFAULT 15)
RETURNS TABLE (
  user_id uuid,
  event_id uuid,
  token text,
  title text,
  location text,
  event_date date,
  event_time text
)
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    np.user_id,
    np.event_id,
    dpt.token,
    e.title,
    e.location,
    e.date AS event_date,
    e.time AS event_time
  FROM public.notification_preferences np
  JOIN public.device_push_tokens dpt
    ON dpt.user_id = np.user_id
  JOIN public.events e
    ON e.id = np.event_id
  LEFT JOIN public.push_notification_deliveries pnd
    ON pnd.user_id = np.user_id
   AND pnd.event_id = np.event_id
   AND pnd.notification_type = 'event_start'
  WHERE np.enabled = true
    AND pnd.id IS NULL
    AND (e.date::text || ' ' || e.time)::timestamp >= now()
    AND (e.date::text || ' ' || e.time)::timestamp < now() + make_interval(mins => _window_minutes);
$$;

GRANT EXECUTE ON FUNCTION public.get_due_event_start_push(integer) TO service_role;
