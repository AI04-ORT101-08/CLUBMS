import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const SESSION_TIMEOUT_MS = 30_000; // 30 seconds without heartbeat = session expired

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

    // Search tickets by email or phone (no session created)
    if (action === 'search') {
      const { query } = body;
      if (!query || typeof query !== 'string' || query.trim().length < 3) {
        return new Response(JSON.stringify({ error: 'Query too short' }), {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }

      const trimmed = query.trim().toLowerCase();
      let tickets: any[] = [];
      const searchSelect = 'id, ticket_code, user_name, user_email, is_checked_in, checked_in_at, checkin_photo_url, is_fpt_student, is_kiosk, event_id, tier_id, events(title, event_date, location), event_ticket_tiers(name, background_color)';

      // Check if it looks like an email
      if (trimmed.includes('@')) {
        const { data } = await supabase
          .from('tickets')
          .select(searchSelect)
          .ilike('user_email', trimmed);
        tickets = data || [];
      } else {
        // Assume phone number - look up member email first
        const { data: members } = await supabase
          .from('members')
          .select('email')
          .eq('phone', trimmed);

        if (members && members.length > 0) {
          const emails = members.map(m => m.email).filter(Boolean);
          if (emails.length > 0) {
            const { data } = await supabase
              .from('tickets')
              .select(searchSelect)
              .in('user_email', emails);
            tickets = data || [];
          }
        }

        // Also check kiosk_transactions by phone -> find matching tickets by email
        const { data: kioskTxns } = await supabase
          .from('kiosk_transactions')
          .select('customer_email')
          .eq('customer_phone', trimmed);

        if (kioskTxns && kioskTxns.length > 0) {
          const kioskEmails = [...new Set(kioskTxns.map(t => t.customer_email).filter(Boolean))];
          if (kioskEmails.length > 0) {
            const { data: kioskTickets } = await supabase
              .from('tickets')
              .select(searchSelect)
              .in('user_email', kioskEmails);
            if (kioskTickets) {
              const existingIds = new Set(tickets.map(t => t.id));
              for (const t of kioskTickets) {
                if (!existingIds.has(t.id)) tickets.push(t);
              }
            }
          }
        }
      }

      // Flatten tier info onto each ticket
      tickets = tickets.map((t: any) => ({
        ...t,
        tier_name: t.event_ticket_tiers?.name || null,
        tier_background_color: t.event_ticket_tiers?.background_color || null,
      }));

      return new Response(JSON.stringify({ tickets }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    if (action === 'create' || action === 'create_by_code' || action === 'create_by_id') {
      let ticket;
      const ticketSelect = 'id, ticket_code, user_name, user_email, qr_data, is_checked_in, checked_in_at, checkin_photo_url, is_fpt_student, is_kiosk, event_id, ticket_image_url, tier_id, events(title, event_date, location, ticket_template_url, kiosk_ticket_template_url, kiosk_ticket_background_color), event_ticket_tiers(name, ticket_template_url, background_color)';

      if (action === 'create') {
        const { data, error: ticketErr } = await supabase
          .from('tickets')
          .select(ticketSelect)
          .eq('id', ticketId)
          .eq('view_token', viewToken)
          .single();

        if (ticketErr || !data) {
          return new Response(JSON.stringify({ error: 'Invalid ticket link' }), {
            status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          });
        }
        ticket = data;
      } else if (action === 'create_by_id') {
        const { data, error: ticketErr } = await supabase
          .from('tickets')
          .select(ticketSelect)
          .eq('id', body.selectedTicketId)
          .single();

        if (ticketErr || !data) {
          return new Response(JSON.stringify({ error: 'NOT_FOUND' }), {
            status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          });
        }
        ticket = data;
      } else {
        const { data, error: ticketErr } = await supabase
          .from('tickets')
          .select(ticketSelect)
          .eq('ticket_code', ticketCode)
          .single();

        if (ticketErr || !data) {
          return new Response(JSON.stringify({ error: 'NOT_FOUND' }), {
            status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          });
        }
        ticket = data;
      }

      // Determine template: kiosk template (if is_kiosk) > tier's template > event's default
      const kioskTemplate = ticket.is_kiosk ? ticket.events?.kiosk_ticket_template_url : null;
      const tierTemplate = ticket.event_ticket_tiers?.ticket_template_url;
      const templatePath = kioskTemplate || tierTemplate || ticket.events?.ticket_template_url;
      if (templatePath) {
        const { data: signedData } = await supabase.storage
          .from('ticket-templates')
          .createSignedUrl(templatePath, 3600);
        if (signedData?.signedUrl && ticket.events) {
          ticket.events.ticket_template_signed_url = signedData.signedUrl;
        }
      }
      if (ticket.event_ticket_tiers?.name && ticket.events) {
        ticket.events.tier_name = ticket.event_ticket_tiers.name;
      }
      // Expose tier background color for the viewer (kiosk overrides)
      if (ticket.is_kiosk && ticket.events?.kiosk_ticket_background_color) {
        ticket.tier_background_color = ticket.events.kiosk_ticket_background_color;
      } else if (ticket.event_ticket_tiers?.background_color) {
        ticket.tier_background_color = ticket.event_ticket_tiers.background_color;
      }


      const currentTicketId = ticket.id;

      // Check for existing active session
      const { data: existingSessions } = await supabase
        .from('ticket_sessions')
        .select('id, last_heartbeat')
        .eq('ticket_id', currentTicketId)
        .gt('last_heartbeat', new Date(Date.now() - SESSION_TIMEOUT_MS).toISOString());

      if (existingSessions && existingSessions.length > 0) {
        return new Response(JSON.stringify({
          error: 'DEVICE_LOCKED',
          message: 'Vé đang được xem trên thiết bị khác'
        }), {
          status: 200,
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
  } catch (error: unknown) {
    console.error('ticket-session error:', error);
    return new Response(JSON.stringify({ error: error instanceof Error ? error.message : 'Unknown error' }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
