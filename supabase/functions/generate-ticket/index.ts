import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders })
  }

  try {
    const supabaseClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    )

    const { registrationId } = await req.json()

    if (!registrationId) {
      return new Response(
        JSON.stringify({ error: 'Registration ID is required' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    // Use atomic database function with advisory lock to prevent race conditions
    const { data, error } = await supabaseClient.rpc('generate_tickets_atomic', {
      p_registration_id: registrationId
    })

    if (error) {
      console.error('Error generating tickets:', error)
      throw error
    }

    const tickets = data || []
    const alreadyExisted = tickets.length > 0 && tickets[0]?.already_existed

    const { data: reg } = await supabaseClient
      .from('event_registrations')
      .select('payment_method')
      .eq('id', registrationId)
      .single()

    const ticketIds = tickets.map((t: any) => t.id).filter(Boolean)

    if (ticketIds.length > 0 && reg?.payment_method && String(reg.payment_method).startsWith('kiosk_')) {
      await supabaseClient
        .from('tickets')
        .update({ is_kiosk: true })
        .in('id', ticketIds)
    }

    const isFptPaymentMethod = reg?.payment_method === 'fpt_student' || reg?.payment_method === 'fpt_student_paid'
    if (ticketIds.length > 0) {
      let shouldMarkFpt = isFptPaymentMethod

      if (!shouldMarkFpt) {
        const { data: fptReg } = await supabaseClient
          .from('fpt_student_registrations')
          .select('id')
          .eq('event_registration_id', registrationId)
          .eq('status', 'approved')
          .maybeSingle()

        shouldMarkFpt = !!fptReg
      }

      if (shouldMarkFpt) {
        await supabaseClient
          .from('tickets')
          .update({ is_fpt_student: true })
          .in('id', ticketIds)
      }
    }

    console.log(`${alreadyExisted ? 'Found existing' : 'Generated'} ${tickets.length} tickets for registration ${registrationId}`)

    return new Response(
      JSON.stringify({ 
        success: true, 
        tickets,
        ticketCount: tickets.length,
        message: alreadyExisted 
          ? 'Tickets already generated' 
          : `Successfully generated ${tickets.length} ticket(s)` 
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )
  } catch (error: any) {
    console.error('Error generating tickets:', error)
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )
  }
})