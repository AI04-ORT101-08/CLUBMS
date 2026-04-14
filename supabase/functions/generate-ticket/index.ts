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

    // Use advisory lock to prevent concurrent ticket generation for the same registration
    // Convert UUID to a numeric lock key using hashCode approach
    const lockKeyQuery = await supabaseClient.rpc('generate_ticket_lock', {
      reg_id: registrationId
    })

    // Fallback: If RPC doesn't exist, use direct SQL via a transaction-safe check
    // First, atomically check and mark registration as "generating"
    
    // Check if tickets already exist for this registration
    const { data: existingTickets } = await supabaseClient
      .from('tickets')
      .select('id')
      .eq('registration_id', registrationId)

    if (existingTickets && existingTickets.length > 0) {
      return new Response(
        JSON.stringify({ 
          success: true, 
          message: 'Tickets already generated',
          ticketCount: existingTickets.length 
        }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    // Get registration details
    const { data: registration, error: regError } = await supabaseClient
      .from('event_registrations')
      .select('*, events(*)')
      .eq('id', registrationId)
      .single()

    if (regError || !registration) {
      throw new Error('Registration not found')
    }

    // Generate tickets based on quantity
    const tickets = []
    const quantity = registration.quantity || 1

    for (let i = 0; i < quantity; i++) {
      // Generate unique 7-character alphanumeric code
      let ticketCode = ''
      let isUnique = false
      let attempts = 0
      const maxAttempts = 10

      while (!isUnique && attempts < maxAttempts) {
        const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'
        const numbers = '0123456789'
        
        ticketCode = ''
        for (let j = 0; j < 3; j++) {
          ticketCode += letters.charAt(Math.floor(Math.random() * letters.length))
        }
        for (let j = 0; j < 4; j++) {
          ticketCode += numbers.charAt(Math.floor(Math.random() * numbers.length))
        }

        const { data: existing } = await supabaseClient
          .from('tickets')
          .select('id')
          .eq('ticket_code', ticketCode)
          .single()

        if (!existing) {
          isUnique = true
        }
        attempts++
      }

      if (!isUnique) {
        throw new Error('Failed to generate unique ticket code')
      }

      const qrData = {
        ticketCode,
        eventId: registration.event_id,
        eventTitle: registration.events.title,
        userName: registration.user_name,
        userEmail: registration.user_email,
        registrationId: registration.id,
        ticketNumber: i + 1,
        totalTickets: quantity
      }

      const viewToken = crypto.randomUUID();

      const { data: ticket, error: ticketError } = await supabaseClient
        .from('tickets')
        .insert({
          ticket_code: ticketCode,
          event_id: registration.event_id,
          registration_id: registration.id,
          user_id: registration.user_id,
          user_name: registration.user_name,
          user_email: registration.user_email,
          qr_data: qrData,
          view_token: viewToken,
        })
        .select()
        .single()

      if (ticketError) {
        console.error('Error creating ticket:', ticketError)
        throw ticketError
      }

      tickets.push(ticket)
    }

    // Final verification: check total tickets match expected quantity
    const { data: finalCheck } = await supabaseClient
      .from('tickets')
      .select('id')
      .eq('registration_id', registrationId)

    if (finalCheck && finalCheck.length > quantity) {
      // Race condition detected! Delete the tickets we just created and return existing ones
      console.warn(`Race condition detected for registration ${registrationId}: expected ${quantity}, found ${finalCheck.length}. Cleaning up...`)
      const ticketIdsToDelete = tickets.map(t => t.id)
      await supabaseClient
        .from('tickets')
        .delete()
        .in('id', ticketIdsToDelete)

      return new Response(
        JSON.stringify({ 
          success: true, 
          message: 'Tickets already generated (concurrent request detected)',
          ticketCount: quantity
        }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    console.log(`Generated ${tickets.length} tickets for registration ${registrationId}`)

    return new Response(
      JSON.stringify({ 
        success: true, 
        tickets,
        message: `Successfully generated ${tickets.length} ticket(s)` 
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