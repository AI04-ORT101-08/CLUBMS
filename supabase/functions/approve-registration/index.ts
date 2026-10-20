import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return new Response(
        JSON.stringify({ error: 'No authorization header' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const supabaseClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_ANON_KEY') ?? '',
      { global: { headers: { Authorization: authHeader } } }
    );

    // Verify user is authenticated and is admin
    const { data: { user }, error: userError } = await supabaseClient.auth.getUser();
    if (userError || !user) {
      return new Response(
        JSON.stringify({ error: 'Unauthorized' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Check if user has admin role
    const { data: roles } = await supabaseClient
      .from('user_roles')
      .select('role')
      .eq('user_id', user.id);

    const isAdmin = roles?.some(r => r.role === 'admin' || r.role === 'superadmin');
    if (!isAdmin) {
      return new Response(
        JSON.stringify({ error: 'Forbidden: Admin access required' }),
        { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const { requestId } = await req.json();
    if (!requestId) {
      return new Response(
        JSON.stringify({ error: 'Request ID is required' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Get the registration request
    const { data: request, error: requestError } = await supabaseClient
      .from('registration_requests')
      .select('*')
      .eq('id', requestId)
      .single();

    if (requestError || !request) {
      return new Response(
        JSON.stringify({ error: 'Registration request not found' }),
        { status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    if (request.status !== 'pending') {
      return new Response(
        JSON.stringify({ error: 'Request has already been processed' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Create user account using service role
    const supabaseAdmin = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    );

    const isWeak = (e: any) => e && (e.code === 'weak_password' || /weak|easy to guess|pwned/i.test(e.message || ''));
    const randomPassword = () => crypto.randomUUID() + 'Aa1!' + crypto.randomUUID().slice(0, 8);
    let weakPasswordReplaced = false;

    // Create auth user
    let { data: newUser, error: createUserError } = await supabaseAdmin.auth.admin.createUser({
      email: request.email,
      password: request.password_hash,
      email_confirm: true,
      user_metadata: { full_name: request.full_name },
    });

    if (createUserError && isWeak(createUserError)) {
      weakPasswordReplaced = true;
      ({ data: newUser, error: createUserError } = await supabaseAdmin.auth.admin.createUser({
        email: request.email,
        password: randomPassword(),
        email_confirm: true,
        user_metadata: { full_name: request.full_name },
      }));
    }

    let authUserId: string | null = newUser?.user?.id ?? null;

    if (createUserError) {
      console.error('Create user error:', createUserError);
      const isDuplicate = (createUserError as any).code === 'email_exists'
        || /already been registered|already registered|already exists/i.test(createUserError.message);
      if (!isDuplicate) {
        return new Response(
          JSON.stringify({ error: createUserError.message }),
          { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
      let foundId: string | null = null;
      for (let page = 1; page <= 20 && !foundId; page++) {
        const { data: list, error: listErr } = await supabaseAdmin.auth.admin.listUsers({ page, perPage: 200 });
        if (listErr) break;
        const match = list.users.find(u => (u.email || '').toLowerCase() === request.email.toLowerCase());
        if (match) foundId = match.id;
        if (!list.users.length || list.users.length < 200) break;
      }
      if (!foundId) {
        return new Response(
          JSON.stringify({ error: 'Email đã tồn tại nhưng không tìm thấy user tương ứng' }),
          { status: 409, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
      authUserId = foundId;
      const { error: updErr } = await supabaseAdmin.auth.admin.updateUserById(foundId, {
        password: request.password_hash,
        email_confirm: true,
        user_metadata: { full_name: request.full_name },
      });
      if (updErr && isWeak(updErr)) {
        // Keep the existing password; just confirm the account
        weakPasswordReplaced = true;
        await supabaseAdmin.auth.admin.updateUserById(foundId, {
          email_confirm: true,
          user_metadata: { full_name: request.full_name },
        });
      }
    }

    // Add member to members table
    const { error: memberError } = await supabaseAdmin
      .from('members')
      .insert({
        name: request.full_name,
        mssv: request.mssv,
        email: request.email,
        phone: request.phone,
        department: request.department,
      });

    if (memberError) {
      console.error('Create member error:', memberError);
      // Don't fail the whole operation if member creation fails
    }

    // Assign user role (upsert to avoid duplicate error if user already had a role)
    if (authUserId) {
      const { data: existingRole } = await supabaseAdmin
        .from('user_roles')
        .select('id')
        .eq('user_id', authUserId)
        .maybeSingle();
      if (!existingRole) {
        const { error: roleError } = await supabaseAdmin
          .from('user_roles')
          .insert({ user_id: authUserId, role: 'user' });
        if (roleError) console.error('Assign role error:', roleError);
      }
    }

    // Update registration request status
    const { error: updateError } = await supabaseAdmin
      .from('registration_requests')
      .update({
        status: 'approved',
        handled_by: user.id,
        handled_at: new Date().toISOString(),
      })
      .eq('id', requestId);

    if (updateError) {
      console.error('Update request error:', updateError);
    }

    return new Response(
      JSON.stringify({ 
        success: true, 
        message: 'Account created successfully',
        userId: authUserId,
        weakPasswordReplaced
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('Error:', error);
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    return new Response(
      JSON.stringify({ error: errorMessage }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
