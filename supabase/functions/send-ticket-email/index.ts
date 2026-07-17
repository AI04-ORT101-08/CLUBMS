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
    const { registrationId } = await req.json();

    if (!registrationId) {
      throw new Error('registrationId is required');
    }

    console.log('Sending ticket email for registration:', registrationId);

    const supabaseAdmin = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    );

    // Get registration details
    const { data: registration, error: regError } = await supabaseAdmin
      .from('event_registrations')
      .select(`
        *,
        events:event_id (
          title,
          event_date,
          location
        )
      `)
      .eq('id', registrationId)
      .single();

    if (regError || !registration) {
      console.error('Error fetching registration:', regError);
      throw new Error('Registration not found');
    }

    // Get tickets for this registration
    const { data: tickets, error: ticketsError } = await supabaseAdmin
      .from('tickets')
      .select('id, ticket_code, view_token')
      .eq('registration_id', registrationId);

    if (ticketsError) {
      console.error('Error fetching tickets:', ticketsError);
      throw new Error('Tickets not found');
    }

    console.log(`Found ${tickets?.length || 0} tickets for registration`);

    // Tenant branding (if event/registration belongs to a tenant)
    let organizerName = '';
    let organizerLogoUrl = '';
    if (registration.tenant_id) {
      const { data: tenant } = await supabaseAdmin
        .from('tenants')
        .select('name, sender_email_name, logo_url')
        .eq('id', registration.tenant_id)
        .maybeSingle();
      if (tenant) {
        organizerName = tenant.sender_email_name || tenant.name || '';
        organizerLogoUrl = tenant.logo_url || '';
      }
    }

    // Format event date
    const eventDate = new Date(registration.events.event_date);
    const formattedDate = eventDate.toLocaleDateString('vi-VN', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });

    const appBaseUrl = 'https://miraijc.id.vn';

    // Build ticket data for the template
    const ticketData = (tickets || []).map((ticket: any) => ({
      ticketCode: ticket.ticket_code,
      viewUrl: `${appBaseUrl}/ticket-view/${ticket.id}?token=${ticket.view_token || ''}`,
    }));

    // Send via transactional email system
    const { data, error } = await supabaseAdmin.functions.invoke('send-transactional-email', {
      body: {
        templateName: 'ticket-confirmation',
        recipientEmail: registration.user_email,
        idempotencyKey: `ticket-confirm-${registrationId}`,
        templateData: {
          userName: registration.user_name,
          eventTitle: registration.events.title,
          eventDate: formattedDate,
          eventLocation: registration.events.location || '',
          quantity: registration.quantity,
          totalAmount: registration.total_amount,
          paymentMethod: registration.payment_method || 'sepay',
          tickets: ticketData,
          organizerName,
          organizerLogoUrl,
        },
      },
    });

    if (error) {
      console.error('Error sending transactional email:', error);
      throw new Error('Failed to send ticket email');
    }

    console.log('Ticket email enqueued successfully:', data);

    return new Response(
      JSON.stringify({
        success: true,
        message: 'Ticket confirmation email sent successfully',
        ticketCount: tickets?.length || 0,
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    console.error('Error in send-ticket-email function:', error);
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    return new Response(
      JSON.stringify({ error: errorMessage }),
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }
});
