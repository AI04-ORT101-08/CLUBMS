import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return new Response(
        JSON.stringify({ error: 'No authorization header' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const supabaseClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_ANON_KEY') ?? '',
      { global: { headers: { Authorization: authHeader } } }
    );

    // Verify admin
    const { data: { user }, error: userError } = await supabaseClient.auth.getUser();
    if (userError || !user) {
      return new Response(
        JSON.stringify({ error: 'Unauthorized' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const { data: roles } = await supabaseClient
      .from('user_roles')
      .select('role')
      .eq('user_id', user.id);

    const isAdmin = roles?.some((r: any) => r.role === 'admin' || r.role === 'superadmin');
    if (!isAdmin) {
      return new Response(
        JSON.stringify({ error: 'Forbidden: Admin access required' }),
        { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const { eventId, userName, userEmail, quantity, tierId } = await req.json();

    if (!eventId || !userName || !userEmail) {
      return new Response(
        JSON.stringify({ error: 'eventId, userName, userEmail are required' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const qty = Math.max(1, Math.min(10, parseInt(quantity) || 1));

    const supabaseAdmin = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    );

    // Get event info
    const { data: event, error: eventError } = await supabaseAdmin
      .from('events')
      .select('id, title, ticket_price')
      .eq('id', eventId)
      .single();

    if (eventError || !event) {
      return new Response(
        JSON.stringify({ error: 'Event not found' }),
        { status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Validate tier if provided
    if (tierId) {
      const { data: tier, error: tierError } = await supabaseAdmin
        .from('event_ticket_tiers')
        .select('id, event_id, name')
        .eq('id', tierId)
        .maybeSingle();
      console.log('Tier lookup:', { tierId, eventId, tier, tierError });
      if (tierError) {
        return new Response(
          JSON.stringify({ error: `Tier lookup failed: ${tierError.message}` }),
          { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
      if (!tier) {
        return new Response(
          JSON.stringify({ error: `Hạng vé không tồn tại (id=${tierId})` }),
          { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
      if (tier.event_id !== eventId) {
        return new Response(
          JSON.stringify({ error: `Hạng vé "${tier.name}" không thuộc sự kiện này` }),
          { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
    }

    // Create registration with confirmed status
    const { data: registration, error: regError } = await supabaseAdmin
      .from('event_registrations')
      .insert({
        event_id: eventId,
        user_name: userName.trim(),
        user_email: userEmail.trim(),
        quantity: qty,
        total_amount: 0,
        payment_status: 'completed',
        payment_method: 'manual',
        transaction_code: `MANUAL-${Date.now().toString(36).toUpperCase()}`,
      })
      .select('id')
      .single();

    if (regError || !registration) {
      console.error('Registration error:', regError);
      return new Response(
        JSON.stringify({ error: 'Failed to create registration' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    console.log('Created manual registration:', registration.id);

    // Generate tickets atomically
    const { data: tickets, error: ticketError } = await supabaseAdmin.rpc(
      'generate_tickets_atomic',
      { p_registration_id: registration.id }
    );

    if (ticketError) {
      console.error('Ticket generation error:', ticketError);
      return new Response(
        JSON.stringify({ error: 'Failed to generate tickets' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    console.log('Generated tickets:', tickets);

    // Assign tier to created tickets
    if (tierId) {
      const { data: updatedRows, error: updateTierErr } = await supabaseAdmin
        .from('tickets')
        .update({ tier_id: tierId })
        .eq('registration_id', registration.id)
        .select('id, tier_id');
      if (updateTierErr) {
        console.error('Failed to set tier_id:', updateTierErr);
      } else {
        console.log('Tier assigned to tickets:', updatedRows);
      }
    }

    // Send ticket email
    try {
      const emailUrl = `${Deno.env.get('SUPABASE_URL')}/functions/v1/send-ticket-email`;
      const emailRes = await fetch(emailUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')}`,
        },
        body: JSON.stringify({ registrationId: registration.id }),
      });

      const emailResult = await emailRes.json();
      if (!emailRes.ok) {
        console.error('Email send error:', emailResult);
      } else {
        console.log('Email sent:', emailResult);
      }
    } catch (emailErr) {
      console.error('Email send failed:', emailErr);
    }

    return new Response(
      JSON.stringify({
        success: true,
        registrationId: registration.id,
        ticketCount: Array.isArray(tickets) ? tickets.length : 0,
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('Error:', error);
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    return new Response(
      JSON.stringify({ error: errorMessage }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
