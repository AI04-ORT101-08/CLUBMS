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
    const supabaseClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_ANON_KEY') ?? '',
      {
        global: {
          headers: { Authorization: req.headers.get('Authorization')! },
        },
      }
    );

    // Get user from auth header (for logging purposes)
    const {
      data: { user },
      error: authError,
    } = await supabaseClient.auth.getUser();

    if (authError || !user) {
      throw new Error('Unauthorized');
    }

    console.log('Checking pending payments for user:', user.id);

    // Create admin client for updating payments (bypasses RLS)
    const supabaseAdmin = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    );

    // Get all pending payments
    const { data: pendingPayments, error: paymentsError } = await supabaseClient
      .from('fund_payments')
      .select('*')
      .eq('status', 'pending')
      .gt('expires_at', new Date().toISOString());

    if (paymentsError) {
      console.error('Error fetching pending payments:', paymentsError);
      throw paymentsError;
    }

    if (!pendingPayments || pendingPayments.length === 0) {
      console.log('No pending payments found');
      return new Response(
        JSON.stringify({ verified: [], message: 'No pending payments' }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    console.log(`Found ${pendingPayments.length} pending payments`);

    // Call SePay API
    const sepayApiToken = Deno.env.get('SEPAY_API_TOKEN');
    if (!sepayApiToken) {
      throw new Error('SEPAY_API_TOKEN not configured');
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

    const verifiedPayments = [];

    // Check each pending payment against SePay transactions
    for (const payment of pendingPayments) {
      const matchingTransaction = sepayData.transactions?.find(
        (tx) => tx.transaction_content.includes(payment.transaction_code)
      );

      if (matchingTransaction) {
        console.log(`Found matching transaction for code: ${payment.transaction_code}`);
        
        // Update payment status to success using admin client
        const { error: updateError } = await supabaseAdmin
          .from('fund_payments')
          .update({ status: 'success', updated_at: new Date().toISOString() })
          .eq('id', payment.id);

        if (updateError) {
          console.error('Error updating payment:', updateError);
        } else {
          console.log(`Successfully updated payment ${payment.id} to success`);
          verifiedPayments.push({
            id: payment.id,
            transaction_code: payment.transaction_code,
            amount: payment.amount,
          });
        }
      }
    }

    console.log(`Verified ${verifiedPayments.length} payments`);

    return new Response(
      JSON.stringify({
        verified: verifiedPayments,
        message: `Verified ${verifiedPayments.length} payment(s)`,
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    console.error('Error in verify-payment function:', error);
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
