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
    const { email, mssv, fullName } = await req.json()

    if (!email || !mssv) {
      return new Response(
        JSON.stringify({ error: 'Email and MSSV are required' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    const supabaseAdmin = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    )

    // Create auth account with email and mssv as password
    const { data: authData, error: authError } = await supabaseAdmin.auth.admin.createUser({
      email: email,
      password: mssv,
      email_confirm: true,
      user_metadata: {
        full_name: fullName || ''
      }
    })

    if (authError) {
      // If user already exists, that's okay, just log it
      if (authError.message.includes('already registered')) {
        console.log('User already exists:', email)
        return new Response(
          JSON.stringify({ success: true, message: 'User already exists' }),
          { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        )
      }
      throw authError
    }

    // Assign default user role
    const { error: roleError } = await supabaseAdmin
      .from('user_roles')
      .insert({
        user_id: authData.user.id,
        role: 'user'
      })

    if (roleError) {
      console.error('Error assigning role:', roleError)
    }

    console.log('Auth account created for:', email)

    return new Response(
      JSON.stringify({ 
        success: true, 
        message: 'Account created successfully',
        userId: authData.user.id
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )
  } catch (error: any) {
    console.error('Error creating member account:', error)
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )
  }
})
