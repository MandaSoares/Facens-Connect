-- Schedule automatic event-start push delivery every 5 minutes
CREATE EXTENSION IF NOT EXISTS pg_cron;
CREATE EXTENSION IF NOT EXISTS pg_net;

CREATE TABLE IF NOT EXISTS public.push_scheduler_config (
  id boolean PRIMARY KEY DEFAULT true,
  function_url text,
  apikey text,
  enabled boolean NOT NULL DEFAULT true,
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (id = true)
);

ALTER TABLE public.push_scheduler_config ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.invoke_event_start_push_scheduler()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  cfg public.push_scheduler_config%ROWTYPE;
BEGIN
  SELECT *
  INTO cfg
  FROM public.push_scheduler_config
  WHERE id = true
    AND enabled = true;

  IF NOT FOUND OR cfg.function_url IS NULL OR cfg.apikey IS NULL THEN
    RETURN;
  END IF;

  PERFORM net.http_post(
    url := cfg.function_url,
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || cfg.apikey,
      'apikey', cfg.apikey
    ),
    body := '{}'::jsonb
  );
END;
$$;

INSERT INTO public.push_scheduler_config (id, function_url, apikey, enabled)
VALUES (
  true,
  'https://ebqbniosgnvfkabmkzaj.supabase.co/functions/v1/send-event-start-push',
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImVicWJuaW9zZ252ZmthYm1remFqIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzU5NDI5MDEsImV4cCI6MjA5MTUxODkwMX0.UtkuROH6G-dgRynfk0D_tWS93W2OU0Ol2-0s3yfMLXY',
  true
)
ON CONFLICT (id) DO UPDATE
SET function_url = EXCLUDED.function_url,
    apikey = EXCLUDED.apikey,
    enabled = EXCLUDED.enabled,
    updated_at = now();

DO $$
DECLARE
  existing_job_id bigint;
BEGIN
  SELECT jobid
  INTO existing_job_id
  FROM cron.job
  WHERE jobname = 'send-event-start-push-every-5m';

  IF existing_job_id IS NOT NULL THEN
    PERFORM cron.unschedule(existing_job_id);
  END IF;

  PERFORM cron.schedule(
    'send-event-start-push-every-5m',
    '*/5 * * * *',
    'SELECT public.invoke_event_start_push_scheduler();'
  );
END;
$$;
