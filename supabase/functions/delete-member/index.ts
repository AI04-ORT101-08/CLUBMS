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
    const { memberId } = await req.json()

    if (!memberId) {
      return new Response(
        JSON.stringify({ error: 'Member ID is required' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    // Get authorization header to verify user
    const authHeader = req.headers.get('Authorization')
    if (!authHeader) {
      return new Response(
        JSON.stringify({ error: 'Unauthorized' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    const supabaseAdmin = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    )

    // Verify user has admin or superadmin role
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

    // Check if user has admin or superadmin role
    const { data: roles, error: rolesError } = await supabaseAdmin
      .from('user_roles')
      .select('role')
      .eq('user_id', user.id)

    if (rolesError) {
      console.error('Error checking roles:', rolesError)
      throw new Error('Failed to verify user permissions')
    }

    const hasAdminRole = roles?.some(r => r.role === 'admin' || r.role === 'superadmin')
    if (!hasAdminRole) {
      return new Response(
        JSON.stringify({ error: 'Forbidden: Admin or superadmin role required' }),
        { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    // Get member's email first
    const { data: member, error: memberError } = await supabaseAdmin
      .from('members')
      .select('email')
      .eq('id', memberId)
      .single()

    if (memberError) {
      console.error('Error fetching member:', memberError)
      throw new Error('Member not found')
    }

    if (!member.email) {
      // If member has no email, just delete the member record
      const { error: deleteError } = await supabaseAdmin
        .from('members')
        .delete()
        .eq('id', memberId)

      if (deleteError) throw deleteError

      return new Response(
        JSON.stringify({ 
          success: true, 
          message: 'Member deleted (no associated account)'
        }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    // Find auth user by email (case-insensitive)
    const { data: { users }, error: listError } = await supabaseAdmin.auth.admin.listUsers()
    
    if (listError) {
      console.error('Error listing users:', listError)
      throw listError
    }

    const authUser = users.find(u => u.email?.toLowerCase() === member.email?.toLowerCase())
    console.log(`Looking for auth user with email: ${member.email}, Found: ${authUser ? 'Yes' : 'No'}`)

    if (authUser) {
      // Delete user_roles first
      const { error: deleteRolesError } = await supabaseAdmin
        .from('user_roles')
        .delete()
        .eq('user_id', authUser.id)
      
      if (deleteRolesError) {
        console.error('Error deleting user roles:', deleteRolesError)
      } else {
        console.log(`Deleted user roles for: ${authUser.email}`)
      }

      // Delete profile
      const { error: deleteProfileError } = await supabaseAdmin
        .from('profiles')
        .delete()
        .eq('id', authUser.id)
      
      if (deleteProfileError) {
        console.error('Error deleting profile:', deleteProfileError)
      } else {
        console.log(`Deleted profile for: ${authUser.email}`)
      }

      // Delete auth user
      const { error: deleteAuthError } = await supabaseAdmin.auth.admin.deleteUser(authUser.id)
      
      if (deleteAuthError) {
        console.error('Error deleting auth user:', deleteAuthError)
      } else {
        console.log(`Deleted auth user: ${authUser.email}`)
      }
    }

    // Delete member record
    const { error: deleteMemberError } = await supabaseAdmin
      .from('members')
      .delete()
      .eq('id', memberId)

    if (deleteMemberError) {
      console.error('Error deleting member:', deleteMemberError)
      throw deleteMemberError
    }

    console.log(`Successfully deleted member and associated account: ${member.email}`)

    return new Response(
      JSON.stringify({ 
        success: true, 
        message: 'Member and associated account deleted successfully'
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )
  } catch (error: any) {
    console.error('Error in delete-member function:', error)
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )
  }
})
