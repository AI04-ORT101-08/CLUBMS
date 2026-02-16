import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders })
  }

  try {
    const supabaseAdmin = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    )

    // Verify caller is superadmin
    const authHeader = req.headers.get('Authorization')
    if (!authHeader) throw new Error('No auth')

    const token = authHeader.replace('Bearer ', '')
    const { data: { user }, error: authError } = await supabaseAdmin.auth.getUser(token)
    if (authError || !user) throw new Error('Unauthorized')

    const { data: roleData } = await supabaseAdmin
      .from('user_roles')
      .select('role')
      .eq('user_id', user.id)
      .single()

    if (!roleData || roleData.role !== 'superadmin') {
      throw new Error('Only superadmin can roll dice')
    }

    const { roundId } = await req.json()
    if (!roundId) throw new Error('roundId required')

    // Check round exists and is in betting status
    const { data: round, error: roundError } = await supabaseAdmin
      .from('game_rounds')
      .select('*')
      .eq('id', roundId)
      .single()

    if (roundError || !round) throw new Error('Round not found')
    if (round.status !== 'betting') throw new Error('Round is not in betting phase')

    // Roll dice
    const dice1 = Math.floor(Math.random() * 6) + 1
    const dice2 = Math.floor(Math.random() * 6) + 1
    const dice3 = Math.floor(Math.random() * 6) + 1
    const total = dice1 + dice2 + dice3
    const result = total >= 11 ? 'tai' : 'xiu'

    // Update round with rolling status first
    await supabaseAdmin
      .from('game_rounds')
      .update({ status: 'rolling', dice1, dice2, dice3, total, result })
      .eq('id', roundId)

    // Wait 3 seconds for animation, then complete
    await new Promise(resolve => setTimeout(resolve, 3000))

    // Update round to completed
    await supabaseAdmin
      .from('game_rounds')
      .update({ status: 'completed', completed_at: new Date().toISOString() })
      .eq('id', roundId)

    // Process bets
    const { data: bets } = await supabaseAdmin
      .from('game_bets')
      .select('*')
      .eq('round_id', roundId)

    if (bets && bets.length > 0) {
      for (const bet of bets) {
        const won = bet.bet_choice === result
        const payout = won ? bet.amount * 2 : 0

        // Update bet result
        await supabaseAdmin
          .from('game_bets')
          .update({ won, payout })
          .eq('id', bet.id)

        // Update wallet
        if (won) {
          const { data: wallet } = await supabaseAdmin
            .from('game_wallets')
            .select('balance')
            .eq('user_id', bet.user_id)
            .single()

          if (wallet) {
            await supabaseAdmin
              .from('game_wallets')
              .update({ balance: wallet.balance + payout })
              .eq('user_id', bet.user_id)
          }
        }
      }
    }

    return new Response(
      JSON.stringify({ success: true, dice1, dice2, dice3, total, result }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )
  } catch (error: any) {
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )
  }
})
