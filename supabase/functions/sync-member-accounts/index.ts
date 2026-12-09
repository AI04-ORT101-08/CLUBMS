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
    const authHeader = req.headers.get('Authorization')
    if (!authHeader) {
      return new Response(
        JSON.stringify({ error: 'Unauthorized' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    const supabaseClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_ANON_KEY') ?? '',
      { global: { headers: { Authorization: authHeader } } }
    )

    const { data: { user }, error: userError } = await supabaseClient.auth.getUser()
    if (userError || !user) {
      return new Response(
        JSON.stringify({ error: 'Unauthorized' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    const supabaseAdmin = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    )

    const { data: roles } = await supabaseAdmin
      .from('user_roles')
      .select('role')
      .eq('user_id', user.id)

    if (!roles?.some(r => r.role === 'superadmin')) {
      return new Response(
        JSON.stringify({ error: 'Forbidden: Superadmin access required' }),
        { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    // Get all members with email
    const { data: members, error: membersError } = await supabaseAdmin
      .from('members')
      .select('id, name, mssv, email')
      .not('email', 'is', null)

    if (membersError) throw membersError

    console.log(`Found ${members?.length || 0} members to sync`)

    const results = {
      total: members?.length || 0,
      created: 0,
      existing: 0,
      failed: 0,
      errors: [] as string[]
    }

    for (const member of members || []) {
      try {
        // Try to create auth account
        const { data: authData, error: authError } = await supabaseAdmin.auth.admin.createUser({
          email: member.email,
          password: member.mssv,
          email_confirm: true,
          user_metadata: {
            full_name: member.name
          }
        })

        if (authError) {
          // User already exists
          if (authError.message.includes('already registered')) {
            console.log(`User already exists: ${member.email}`)
            results.existing++
            continue
          }
          throw authError
        }

        // Assign user role
        const { error: roleError } = await supabaseAdmin
          .from('user_roles')
          .insert({
            user_id: authData.user.id,
            role: 'user'
          })

        if (roleError && !roleError.message.includes('duplicate')) {
          console.error(`Error assigning role for ${member.email}:`, roleError)
        }

        console.log(`Created auth account for: ${member.email}`)
        results.created++
      } catch (error: any) {
        console.error(`Failed to create account for ${member.email}:`, error)
        results.failed++
        results.errors.push(`${member.email}: ${error.message}`)
      }
    }

    return new Response(
      JSON.stringify({ 
        success: true,
        results
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )
  } catch (error: any) {
    console.error('Error syncing member accounts:', error)
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )
  }
})
