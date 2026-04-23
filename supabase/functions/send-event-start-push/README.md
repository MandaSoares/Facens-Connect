# send-event-start-push

Edge Function que envia push notifications para eventos prestes a iniciar.

## Deploy

```bash
npx supabase functions deploy send-event-start-push
```

## Invoke manual

```bash
npx supabase functions invoke send-event-start-push
```

## Agendamento sugerido

Executar a cada 5 minutos (cron externo ou Supabase Scheduler) para enviar avisos de eventos dos proximos 15 minutos.

## Agendamento atual no projeto

O projeto ja possui migration para configurar job interno (`pg_cron`) com execucao a cada 5 minutos:

- `20260412113000_schedule_event_start_push.sql`

Esse job chama `public.invoke_event_start_push_scheduler()`, que dispara a Edge Function `send-event-start-push`.
