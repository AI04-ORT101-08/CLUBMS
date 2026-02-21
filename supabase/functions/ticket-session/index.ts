import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const SESSION_TIMEOUT_MS = 15_000; // 15 seconds without heartbeat = session expired

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    );

    const body = await req.json();
    const { action, ticketId, viewToken, sessionToken, ticketCode } = body;

    // Clean up expired sessions first
    await supabase
      .from('ticket_sessions')
      .delete()
      .lt('last_heartbeat', new Date(Date.now() - SESSION_TIMEOUT_MS).toISOString());

    if (action === 'create' || action === 'create_by_code') {
      let ticket;

      if (action === 'create') {
        // Validate view token
        const { data, error: ticketErr } = await supabase
          .from('tickets')
          .select('id, ticket_code, user_name, user_email, qr_data, is_checked_in, checked_in_at, event_id, ticket_image_url, events(title, event_date, location)')
          .eq('id', ticketId)
          .eq('view_token', viewToken)
          .single();

        if (ticketErr || !data) {
          return new Response(JSON.stringify({ error: 'Invalid ticket link' }), {
            status: 403,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          });
        }
        ticket = data;
      } else {
        // Lookup by ticket_code
        const { data, error: ticketErr } = await supabase
          .from('tickets')
          .select('id, ticket_code, user_name, user_email, qr_data, is_checked_in, checked_in_at, event_id, ticket_image_url, events(title, event_date, location)')
          .eq('ticket_code', ticketCode)
          .single();

        if (ticketErr || !data) {
          return new Response(JSON.stringify({ error: 'NOT_FOUND' }), {
            status: 404,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          });
        }
        ticket = data;
      }

      const currentTicketId = ticket.id;

      // Check for existing active session
      const { data: existingSessions } = await supabase
        .from('ticket_sessions')
        .select('id, last_heartbeat')
        .eq('ticket_id', currentTicketId);

      if (existingSessions && existingSessions.length > 0) {
        return new Response(JSON.stringify({
          error: 'DEVICE_LOCKED',
          message: 'Vé đang được xem trên thiết bị khác'
        }), {
          status: 423,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }

      // Create new session
      const newToken = crypto.randomUUID();
      const userAgent = req.headers.get('user-agent') || '';

      await supabase.from('ticket_sessions').insert({
        ticket_id: currentTicketId,
        session_token: newToken,
        user_agent: userAgent,
      });

      return new Response(JSON.stringify({
        sessionToken: newToken,
        ticket,
      }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    if (action === 'heartbeat') {
      const { data, error } = await supabase
        .from('ticket_sessions')
        .update({ last_heartbeat: new Date().toISOString() })
        .eq('session_token', sessionToken)
        .select('id')
        .single();

      if (error || !data) {
        return new Response(JSON.stringify({ error: 'SESSION_EXPIRED' }), {
          status: 410,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }

      return new Response(JSON.stringify({ ok: true }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    if (action === 'release') {
      await supabase
        .from('ticket_sessions')
        .delete()
        .eq('session_token', sessionToken);

      return new Response(JSON.stringify({ ok: true }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    return new Response(JSON.stringify({ error: 'Invalid action' }), {
      status: 400,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (error) {
    console.error('ticket-session error:', error);
    return new Response(JSON.stringify({ error: error.message }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
