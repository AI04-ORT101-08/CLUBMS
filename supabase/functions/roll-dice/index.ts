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

    if (!roleData || (roleData.role !== 'superadmin' && roleData.role !== 'admin')) {
      throw new Error('Only admin can roll dice')
    }

    const { roundId } = await req.json()
    if (!roundId) throw new Error('roundId required')

    const { data: round, error: roundError } = await supabaseAdmin
      .from('game_rounds')
      .select('*')
      .eq('id', roundId)
      .single()

    if (roundError || !round) throw new Error('Round not found')
    if (round.status !== 'waiting') throw new Error('Round is not in waiting phase')

    // Check if this round belongs to an event room
    const { data: room } = await supabaseAdmin
      .from('game_rooms')
      .select('mode')
      .eq('id', round.room_id)
      .single()

    const isEvent = room?.mode === 'event'

    // Roll dice
    const dice1 = Math.floor(Math.random() * 6) + 1
    const dice2 = Math.floor(Math.random() * 6) + 1
    const dice3 = Math.floor(Math.random() * 6) + 1
    const total = dice1 + dice2 + dice3
    const result = total >= 11 ? 'tai' : 'xiu'

    // Set to rolling (shaking animation) - dice values stored but hidden
    await supabaseAdmin
      .from('game_rounds')
      .update({ status: 'rolling', dice1, dice2, dice3, total, result })
      .eq('id', roundId)

    // Wait 3 seconds for shaking animation
    await new Promise(resolve => setTimeout(resolve, 3000))

    // Transition to betting phase (30 seconds for players to bet)
    const bettingEndsAt = new Date(Date.now() + 90000).toISOString()
    await supabaseAdmin
      .from('game_rounds')
      .update({ status: 'betting', betting_ends_at: bettingEndsAt })
      .eq('id', roundId)

    // Wait 90 seconds for betting
    await new Promise(resolve => setTimeout(resolve, 90000))

    // Auto-bet for players who haven't bet yet
    // Get all players in this room
    let allPlayerIds: string[] = []
    if (isEvent) {
      const { data: eventBalances } = await supabaseAdmin
        .from('game_event_balances')
        .select('user_id')
        .eq('room_id', round.room_id)
      allPlayerIds = (eventBalances || []).map(b => b.user_id)
    } else {
      const { data: wallets } = await supabaseAdmin
        .from('game_wallets')
        .select('user_id')
      allPlayerIds = (wallets || []).map(w => w.user_id)
    }

    // Get players who already bet
    const { data: existingBets } = await supabaseAdmin
      .from('game_bets')
      .select('user_id')
      .eq('round_id', roundId)
    const bettedUserIds = new Set((existingBets || []).map(b => b.user_id))

    // Auto-bet for missing players
    const autoBets = allPlayerIds
      .filter(uid => !bettedUserIds.has(uid))
      .map(uid => ({
        round_id: roundId,
        user_id: uid,
        amount: 5,
        bet_choice: Math.random() < 0.5 ? 'tai' : 'xiu',
      }))

    if (autoBets.length > 0) {
      await supabaseAdmin.from('game_bets').insert(autoBets)

      // Deduct 5 from each auto-betted player's balance
      for (const ab of autoBets) {
        if (isEvent) {
          const { data: eb } = await supabaseAdmin
            .from('game_event_balances')
            .select('balance')
            .eq('user_id', ab.user_id)
            .eq('room_id', round.room_id)
            .single()
          if (eb) {
            await supabaseAdmin
              .from('game_event_balances')
              .update({ balance: eb.balance - 5 })
              .eq('user_id', ab.user_id)
              .eq('room_id', round.room_id)
          }
        } else {
          const { data: w } = await supabaseAdmin
            .from('game_wallets')
            .select('balance')
            .eq('user_id', ab.user_id)
            .single()
          if (w) {
            await supabaseAdmin
              .from('game_wallets')
              .update({ balance: w.balance - 5 })
              .eq('user_id', ab.user_id)
          }
        }
      }
    }

    // Transition to revealing phase - players can now open the bowl
    await supabaseAdmin
      .from('game_rounds')
      .update({ status: 'revealing' })
      .eq('id', roundId)

    // Wait 10 seconds for reveal, then complete and process bets
    await new Promise(resolve => setTimeout(resolve, 10000))

    // Re-fetch round to get possibly modified dice values (admin cheat)
    const { data: finalRound } = await supabaseAdmin
      .from('game_rounds')
      .select('*')
      .eq('id', roundId)
      .single()

    const finalResult = finalRound?.result ?? result
    const finalTotal = finalRound?.total ?? total
    const finalDice1 = finalRound?.dice1 ?? dice1
    const finalDice2 = finalRound?.dice2 ?? dice2
    const finalDice3 = finalRound?.dice3 ?? dice3

    // Update round to completed
    await supabaseAdmin
      .from('game_rounds')
      .update({ status: 'completed', completed_at: new Date().toISOString() })
      .eq('id', roundId)

    // Process bets using final (possibly modified) result
    const { data: bets } = await supabaseAdmin
      .from('game_bets')
      .select('*')
      .eq('round_id', roundId)

    if (bets && bets.length > 0) {
      for (const bet of bets) {
        const won = bet.bet_choice === finalResult
        const payout = won ? bet.amount * 2 : 0

        await supabaseAdmin
          .from('game_bets')
          .update({ won, payout })
          .eq('id', bet.id)

        if (won) {
          if (isEvent) {
            // Event mode: update event balance
            const { data: eventBalance } = await supabaseAdmin
              .from('game_event_balances')
              .select('balance')
              .eq('user_id', bet.user_id)
              .eq('room_id', round.room_id)
              .single()

            if (eventBalance) {
              await supabaseAdmin
                .from('game_event_balances')
                .update({ balance: eventBalance.balance + payout })
                .eq('user_id', bet.user_id)
                .eq('room_id', round.room_id)
            }
          } else {
            // Normal mode: update global wallet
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
    }

    return new Response(
      JSON.stringify({ success: true, dice1: finalDice1, dice2: finalDice2, dice3: finalDice3, total: finalTotal, result: finalResult }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )
  } catch (error: any) {
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )
  }
})
