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
    const { donation_id } = await req.json();

    if (!donation_id) {
      throw new Error('donation_id is required');
    }

    const supabaseAdmin = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    );

    // Get the donation
    const { data: donation, error: donationError } = await supabaseAdmin
      .from('donations')
      .select('*')
      .eq('id', donation_id)
      .eq('status', 'pending')
      .maybeSingle();

    if (donationError) {
      console.error('Error fetching donation:', donationError);
      throw donationError;
    }

    if (!donation) {
      return new Response(
        JSON.stringify({ verified: false, message: 'Donation not found or already verified' }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Call SePay API
    const sepayApiToken = Deno.env.get('SEPAY_API_TOKEN');
    if (!sepayApiToken) {
      throw new Error('SEPAY_API_TOKEN not configured');
    }

    const sepayResponse = await fetch('https://my.sepay.vn/userapi/transactions/list', {
      headers: { 'Authorization': `Bearer ${sepayApiToken}` },
    });

    if (!sepayResponse.ok) {
      throw new Error(`SePay API error: ${sepayResponse.status}`);
    }

    const sepayData: SepayResponse = await sepayResponse.json();

    const normalizedDonationId = donation.id.toLowerCase().replace(/-/g, '');

    const matchingTransaction = sepayData.transactions?.find((tx) => {
      const normalizedContent = tx.transaction_content.toLowerCase().replace(/\s+/g, '').replace(/-/g, '');
      const amountMatch = parseFloat(tx.amount_in) >= donation.amount;
      return normalizedContent.includes(normalizedDonationId) && amountMatch;
    });

    if (matchingTransaction) {
      const { error: updateError } = await supabaseAdmin
        .from('donations')
        .update({
          status: 'paid',
          paid_at: new Date().toISOString(),
          transaction_code: matchingTransaction.id,
          updated_at: new Date().toISOString(),
        })
        .eq('id', donation.id);

      if (updateError) throw updateError;

      return new Response(
        JSON.stringify({ verified: true, donation_id: donation.id, message: 'Donation payment verified' }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    return new Response(
      JSON.stringify({ verified: false, message: 'Payment not verified yet' }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    console.error('Error in verify-donation-payment:', error);
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    return new Response(
      JSON.stringify({ error: errorMessage }),
      { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
