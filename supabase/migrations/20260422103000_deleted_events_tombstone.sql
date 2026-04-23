-- Persistently hide deleted events so seed items do not reappear after refresh.
CREATE TABLE public.deleted_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id uuid,
  event_fingerprint text NOT NULL UNIQUE,
  event_title text NOT NULL DEFAULT '',
  deleted_by uuid REFERENCES auth.users(id),
  deleted_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.deleted_events ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Deleted events are viewable by everyone" ON public.deleted_events
  FOR SELECT TO public
  USING (true);

CREATE POLICY "Admins can insert deleted events" ON public.deleted_events
  FOR INSERT TO authenticated
  WITH CHECK (public.has_role(auth.uid(), 'admin'));
