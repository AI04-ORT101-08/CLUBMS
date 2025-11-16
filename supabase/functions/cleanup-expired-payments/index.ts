import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.81.1'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

Deno.serve(async (req) => {
  // Handle CORS preflight requests
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseAdmin = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    )

    console.log('Starting cleanup of expired payments...')

    // Delete payments that are expired and still pending
    const { data: expiredPayments, error: selectError } = await supabaseAdmin
      .from('fund_payments')
      .select('id, transaction_code, expires_at')
      .eq('status', 'pending')
      .lt('expires_at', new Date().toISOString())

    if (selectError) {
      console.error('Error fetching expired payments:', selectError)
      throw selectError
    }

    console.log(`Found ${expiredPayments?.length || 0} expired payments`)

    if (expiredPayments && expiredPayments.length > 0) {
      // Update status to expired instead of deleting
      const { error: updateError } = await supabaseAdmin
        .from('fund_payments')
        .update({ status: 'expired' })
        .eq('status', 'pending')
        .lt('expires_at', new Date().toISOString())

      if (updateError) {
        console.error('Error updating expired payments:', updateError)
        throw updateError
      }

      console.log(`Successfully expired ${expiredPayments.length} payments:`, 
        expiredPayments.map(p => p.transaction_code))
    }

    return new Response(
      JSON.stringify({ 
        success: true, 
        expired_count: expiredPayments?.length || 0,
        message: 'Cleanup completed successfully'
      }),
      { 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 200 
      }
    )
  } catch (error) {
    console.error('Error in cleanup-expired-payments:', error)
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : 'Unknown error' }),
      { 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 500 
      }
    )
  }
})