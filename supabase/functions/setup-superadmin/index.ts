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
    const { setupKey } = await req.json()

    // Simple one-time setup key (you should change this!)
    const SETUP_KEY = 'miraijc-setup-2024'

    if (setupKey !== SETUP_KEY) {
      return new Response(
        JSON.stringify({ error: 'Invalid setup key' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    const supabaseAdmin = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    )

    // Check if superadmin already exists
    const { data: existingSuperadmin } = await supabaseAdmin
      .from('user_roles')
      .select('*')
      .eq('role', 'superadmin')
      .limit(1)

    if (existingSuperadmin && existingSuperadmin.length > 0) {
      return new Response(
        JSON.stringify({ error: 'Superadmin already exists' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    // Create superadmin user
    const { data: authData, error: authError } = await supabaseAdmin.auth.admin.createUser({
      email: 'superadmin@miraijc.com',
      password: 'vinhduongdeptrai',
      email_confirm: true,
      user_metadata: {
        full_name: 'Super Admin'
      }
    })

    if (authError) throw authError

    // Assign superadmin role
    const { error: roleError } = await supabaseAdmin
      .from('user_roles')
      .insert({
        user_id: authData.user.id,
        role: 'superadmin'
      })

    if (roleError) throw roleError

    console.log('Superadmin account created successfully:', authData.user.email)

    return new Response(
      JSON.stringify({ 
        success: true, 
        message: 'Superadmin account created',
        email: 'superadmin@miraijc.com'
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )
  } catch (error: any) {
    console.error('Error setting up superadmin:', error)
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )
  }
})
