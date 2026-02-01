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
    const body = await req.json();
    // Support both camelCase and snake_case
    const transaction_code = body.transaction_code || body.transactionCode;

    if (!transaction_code) {
      throw new Error('transaction_code is required');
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

    // Get user from auth header (for logging purposes)
    const {
      data: { user },
      error: authError,
    } = await supabaseClient.auth.getUser();

    if (authError || !user) {
      throw new Error('Unauthorized');
    }

    console.log('Checking payment with code:', transaction_code, 'for user:', user.id);

    // Create admin client for updating payments (bypasses RLS)
    const supabaseAdmin = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    );

    // Get the specific pending payment by transaction code for this user
    const { data: pendingPayment, error: paymentsError } = await supabaseClient
      .from('fund_payments')
      .select('*')
      .eq('status', 'pending')
      .eq('transaction_code', transaction_code)
      .eq('user_id', user.id)
      .gt('expires_at', new Date().toISOString())
      .maybeSingle();

    if (paymentsError) {
      console.error('Error fetching payment:', paymentsError);
      throw paymentsError;
    }

    if (!pendingPayment) {
      console.log('Payment not found or expired');
      return new Response(
        JSON.stringify({ verified: [], message: 'Payment not found or expired' }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    console.log('Found pending payment:', pendingPayment.id);

    console.log('Found pending payment:', pendingPayment.id);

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

    // Check if the transaction code exists in SePay transactions
    const matchingTransaction = sepayData.transactions?.find(
      (tx) => tx.transaction_content.includes(transaction_code)
    );

    if (matchingTransaction) {
      console.log(`Found matching transaction for code: ${transaction_code}`);
      
      // Update payment status to completed using admin client
      const { error: updateError } = await supabaseAdmin
        .from('fund_payments')
        .update({ status: 'completed', updated_at: new Date().toISOString() })
        .eq('id', pendingPayment.id);

      if (updateError) {
        console.error('Error updating payment:', updateError);
        throw updateError;
      }

      console.log(`Successfully updated payment ${pendingPayment.id} to completed`);
      
      return new Response(
        JSON.stringify({
          verified: [{
            id: pendingPayment.id,
            transaction_code: pendingPayment.transaction_code,
            amount: pendingPayment.amount,
          }],
          message: 'Payment verified successfully',
        }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    console.log('No matching transaction found yet');
    return new Response(
      JSON.stringify({ verified: [], message: 'Payment not verified yet' }),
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
