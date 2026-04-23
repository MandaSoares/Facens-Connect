import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

type DuePushRow = {
  user_id: string;
  event_id: string;
  token: string;
  title: string;
  location: string;
  event_date: string;
  event_time: string;
};

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL');
    const serviceRole = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');

    if (!supabaseUrl || !serviceRole) {
      return new Response(JSON.stringify({ error: 'Missing Supabase envs' }), {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const supabase = createClient(supabaseUrl, serviceRole);

    const { data: dueRows, error: dueError } = await supabase.rpc('get_due_event_start_push', {
      _window_minutes: 15,
    });

    if (dueError) {
      return new Response(JSON.stringify({ error: dueError.message }), {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const rows = (dueRows ?? []) as DuePushRow[];

    if (rows.length === 0) {
      return new Response(JSON.stringify({ sent: 0, message: 'No due notifications' }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const messages = rows.map((row) => ({
      to: row.token,
      title: 'FACENS Connect',
      body: `${row.title} comeca agora em ${row.location}.`,
      data: {
        eventId: row.event_id,
        userId: row.user_id,
        startsAt: `${row.event_date}T${row.event_time}`,
      },
      sound: 'default',
      priority: 'high',
    }));

    const expoResponse = await fetch('https://exp.host/--/api/v2/push/send', {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(messages),
    });

    const expoJson = await expoResponse.json();

    const deliveryRows = rows.map((row) => ({
      user_id: row.user_id,
      event_id: row.event_id,
      token: row.token,
      notification_type: 'event_start',
      status: expoResponse.ok ? 'sent' : 'error',
      response_body: expoJson,
    }));

    const { error: insertError } = await supabase
      .from('push_notification_deliveries')
      .upsert(deliveryRows, { onConflict: 'user_id,event_id,notification_type' });

    if (insertError) {
      return new Response(JSON.stringify({ error: insertError.message }), {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    return new Response(
      JSON.stringify({
        sent: rows.length,
        expoStatus: expoResponse.status,
      }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  } catch (error) {
    return new Response(JSON.stringify({ error: (error as Error).message }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
