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
    const transaction_code = body.transaction_code || body.transactionCode;

    if (!transaction_code) {
      throw new Error('transaction_code is required');
    }

    // Create admin client for querying speaker_payments (bypasses RLS)
    const supabaseAdmin = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    );

    console.log('Checking speaker payment with code:', transaction_code);

    // Get the specific pending payment by transaction code
    const { data: pendingPayment, error: paymentsError } = await supabaseAdmin
      .from('speaker_payments')
      .select('*')
      .eq('status', 'pending')
      .eq('transaction_code', transaction_code)
      .gt('expires_at', new Date().toISOString())
      .maybeSingle();

    if (paymentsError) {
      console.error('Error fetching speaker payment:', paymentsError);
      throw paymentsError;
    }

    if (!pendingPayment) {
      console.log('Speaker payment not found or expired');
      return new Response(
        JSON.stringify({ verified: false, message: 'Payment not found or expired' }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    console.log('Found pending speaker payment:', pendingPayment.id, 'amount:', pendingPayment.amount);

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

    // Check if the transaction code exists in SePay transactions with matching amount
    const matchingTransaction = sepayData.transactions?.find((tx) => {
      const contentMatch = tx.transaction_content.includes(transaction_code);
      const amountMatch = parseFloat(tx.amount_in) >= pendingPayment.amount;
      
      if (contentMatch) {
        console.log(`Found transaction with code ${transaction_code}, amount_in: ${tx.amount_in}, expected: ${pendingPayment.amount}`);
      }
      
      return contentMatch && amountMatch;
    });

    if (matchingTransaction) {
      console.log(`Verified transaction for code: ${transaction_code}`);
      
      // Update payment status to completed
      const { error: updateError } = await supabaseAdmin
        .from('speaker_payments')
        .update({ 
          status: 'completed', 
          confirmed_at: new Date().toISOString(),
          updated_at: new Date().toISOString() 
        })
        .eq('id', pendingPayment.id);

      if (updateError) {
        console.error('Error updating speaker payment:', updateError);
        throw updateError;
      }

      console.log(`Successfully updated speaker payment ${pendingPayment.id} to completed`);
      
      return new Response(
        JSON.stringify({
          verified: true,
          payment: {
            id: pendingPayment.id,
            transaction_code: pendingPayment.transaction_code,
            amount: pendingPayment.amount,
          },
          message: 'Payment verified successfully',
        }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    console.log('No matching transaction found yet for code:', transaction_code);
    return new Response(
      JSON.stringify({ verified: false, message: 'Payment not verified yet' }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    console.error('Error in verify-speaker-payment function:', error);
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
