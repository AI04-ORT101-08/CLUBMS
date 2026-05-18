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
    const { type, payload } = await req.json();

    if (!type || !payload) {
      throw new Error('type and payload are required');
    }

    // Verify the caller is admin
    const supabaseClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_ANON_KEY') ?? '',
      {
        global: {
          headers: { Authorization: req.headers.get('Authorization')! },
        },
      }
    );

    const { data: { user }, error: authError } = await supabaseClient.auth.getUser();
    if (authError || !user) {
      throw new Error('Unauthorized');
    }

    // Check admin role
    const { data: roles } = await supabaseClient
      .from('user_roles')
      .select('role')
      .eq('user_id', user.id);

    const isAdmin = roles?.some(r => r.role === 'admin' || r.role === 'superadmin');
    if (!isAdmin) {
      throw new Error('Only admins can manually confirm payments');
    }

    const supabaseAdmin = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    );

    console.log(`Manual confirm: type=${type}, payload=`, payload);

    if (type === 'fund') {
      // Update fund_payment status to completed
      const { error } = await supabaseAdmin
        .from('fund_payments')
        .update({ status: 'completed', updated_at: new Date().toISOString() })
        .eq('transaction_code', payload.transactionCode)
        .eq('status', 'pending');

      if (error) {
        console.error('Error updating fund payment:', error);
        throw error;
      }

      console.log('Fund payment manually confirmed');
      return new Response(
        JSON.stringify({ success: true, message: 'Fund payment confirmed' }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    if (type === 'event') {
      const registrationId = payload.registrationId;

      const { data: existingReg } = await supabaseAdmin
        .from('event_registrations')
        .select('payment_method')
        .eq('id', registrationId)
        .maybeSingle();

      const { data: linkedFptReg } = await supabaseAdmin
        .from('fpt_student_registrations')
        .select('id')
        .eq('event_registration_id', registrationId)
        .eq('status', 'approved')
        .maybeSingle();

      const registrationUpdates: Record<string, string> = {
        payment_status: 'completed',
        transaction_code: 'MANUAL_CONFIRM',
        updated_at: new Date().toISOString(),
      };

      if (linkedFptReg && existingReg?.payment_method !== 'fpt_student_paid') {
        registrationUpdates.payment_method = 'fpt_student_paid';
      }

      // Update registration status to completed
      const { error: updateError } = await supabaseAdmin
        .from('event_registrations')
        .update(registrationUpdates)
        .eq('id', registrationId)
        .eq('payment_status', 'pending');

      if (updateError) {
        console.error('Error updating registration:', updateError);
        throw updateError;
      }

      console.log('Registration updated, generating tickets...');

      // Generate tickets
      const { error: ticketError } = await supabaseAdmin.functions.invoke(
        'generate-ticket',
        { body: { registrationId } }
      );

      if (ticketError) {
        console.error('Error generating tickets:', ticketError);
      }

      // Send confirmation email
      const { error: emailError } = await supabaseAdmin.functions.invoke(
        'send-ticket-email',
        { body: { registrationId } }
      );

      if (emailError) {
        console.error('Error sending email:', emailError);
      }

      console.log('Event payment manually confirmed with ticket generation');
      return new Response(
        JSON.stringify({ success: true, message: 'Event payment confirmed, tickets generated' }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    if (type === 'speaker') {
      const { error } = await supabaseAdmin
        .from('speaker_payments')
        .update({
          status: 'completed',
          confirmed_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        })
        .eq('transaction_code', payload.transactionCode)
        .eq('status', 'pending');

      if (error) {
        console.error('Error updating speaker payment:', error);
        throw error;
      }

      console.log('Speaker payment manually confirmed');
      return new Response(
        JSON.stringify({ success: true, message: 'Speaker payment confirmed' }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    throw new Error(`Unknown payment type: ${type}`);
  } catch (error) {
    console.error('Error in manual-confirm-payment:', error);
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    return new Response(
      JSON.stringify({ error: errorMessage }),
      {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }
});
