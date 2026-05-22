import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

interface SepayTransaction {
  id: string;
  transaction_content: string;
  amount_in: string;
  amount_out: string;
  transaction_date: string;
}

interface SepayResponse {
  status: number;
  transactions: SepayTransaction[];
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { registration_id } = await req.json();

    if (!registration_id) {
      throw new Error('registration_id is required');
    }

    const supabaseClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_ANON_KEY') ?? '',
      {
        global: {
          headers: { Authorization: req.headers.get('Authorization')! },
        },
      }
    );

    console.log('Checking payment for registration:', registration_id);

    // Create admin client for updating registrations and creating tickets (bypasses RLS)
    const supabaseAdmin = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    );

    // Get the registration
    const { data: registration, error: registrationError } = await supabaseClient
      .from('event_registrations')
      .select('*')
      .eq('id', registration_id)
      .eq('payment_status', 'pending')
      .maybeSingle();

    if (registrationError) {
      console.error('Error fetching registration:', registrationError);
      throw registrationError;
    }

    if (!registration) {
      console.log('Registration not found or already verified');
      return new Response(
        JSON.stringify({ verified: false, message: 'Registration not found or already verified' }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    console.log('Found pending registration:', registration.id);

    // Resolve SePay token: per-tenant override if registration belongs to a tenant
    let sepayApiToken = Deno.env.get('SEPAY_API_TOKEN') ?? '';
    if (registration.tenant_id) {
      const { data: tenant } = await supabaseAdmin
        .from('tenants')
        .select('sepay_api_token')
        .eq('id', registration.tenant_id)
        .maybeSingle();
      if (tenant?.sepay_api_token) sepayApiToken = tenant.sepay_api_token;
    }
    if (!sepayApiToken) {
      throw new Error('SePay API token not configured for this tenant');
    }

    console.log('Calling SePay API...');
    const sepayResponse = await fetch('https://my.sepay.vn/userapi/transactions/list', {
      headers: {
        'Authorization': `Bearer ${sepayApiToken}`,
      },
    });

    if (!sepayResponse.ok) {
      console.error('SePay API error:', sepayResponse.status);
      throw new Error(`SePay API error: ${sepayResponse.status}`);
    }

    const sepayData: SepayResponse = await sepayResponse.json();
    console.log(`Received ${sepayData.transactions?.length || 0} transactions from SePay`);

    // Normalize registration ID for matching (remove hyphens and convert to lowercase)
    const normalizedRegistrationId = registration.id.toLowerCase().replace(/-/g, '');
    console.log(`Looking for normalized registration ID: ${normalizedRegistrationId}`);

    // Check if payment exists (look for registration_id in transaction content)
    const matchingTransaction = sepayData.transactions?.find((tx) => {
      const normalizedContent = tx.transaction_content.toLowerCase().replace(/\s+/g, '').replace(/-/g, '');
      const amountMatch = parseFloat(tx.amount_in) >= registration.total_amount;
      
      // Log each transaction for debugging
      if (amountMatch && normalizedContent.includes(normalizedRegistrationId.substring(0, 8))) {
        console.log(`Potential match - Content: ${tx.transaction_content}, Amount: ${tx.amount_in}`);
      }
      
      return normalizedContent.includes(normalizedRegistrationId) && amountMatch;
    });

    if (matchingTransaction) {
      console.log(`Found matching transaction for registration: ${registration.id}`);
      
      const { data: linkedFptReg } = await supabaseAdmin
        .from('fpt_student_registrations')
        .select('id')
        .eq('event_registration_id', registration.id)
        .eq('status', 'approved')
        .maybeSingle();

      const registrationUpdates: Record<string, string> = { 
        payment_status: 'completed',
        transaction_code: matchingTransaction.id,
        updated_at: new Date().toISOString() 
      };

      if (linkedFptReg && registration.payment_method !== 'fpt_student_paid') {
        registrationUpdates.payment_method = 'fpt_student_paid';
      }

      // Update registration status to completed using admin client
      const { error: updateError } = await supabaseAdmin
        .from('event_registrations')
        .update(registrationUpdates)
        .eq('id', registration.id);

      if (updateError) {
        console.error('Error updating registration:', updateError);
        throw updateError;
      }

      console.log(`Successfully updated registration ${registration.id} to completed`);
      
      // Generate tickets
      console.log('Generating tickets...');
      const { data: ticketData, error: ticketError } = await supabaseAdmin.functions.invoke(
        'generate-ticket',
        {
          body: { registrationId: registration.id }
        }
      );

      if (ticketError) {
        console.error('Error generating tickets:', ticketError);
      } else {
        console.log('Tickets generated successfully:', ticketData);
      }

      // Send confirmation email
      console.log('Sending ticket confirmation email...');
      const { data: emailData, error: emailError } = await supabaseAdmin.functions.invoke(
        'send-ticket-email',
        {
          body: { registrationId: registration.id }
        }
      );

      if (emailError) {
        console.error('Error sending confirmation email:', emailError);
      } else {
        console.log('Confirmation email sent successfully:', emailData);
      }
      
      return new Response(
        JSON.stringify({
          verified: true,
          registration_id: registration.id,
          message: 'Payment verified and tickets generated successfully',
        }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    console.log('No matching transaction found yet');
    return new Response(
      JSON.stringify({ verified: false, message: 'Payment not verified yet' }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    console.error('Error in verify-event-payment function:', error);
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
