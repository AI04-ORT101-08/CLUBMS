import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.81.1";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  // Handle CORS preflight requests
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { email } = await req.json();

    if (!email) {
      return new Response(
        JSON.stringify({ error: 'Email is required' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Normalize email
    const normalizedEmail = email.toLowerCase().trim();

    // Create admin client
    const supabaseAdmin = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    );

    const { data: profile } = await supabaseAdmin
      .from('profiles')
      .select('id, full_name, email')
      .eq('email', normalizedEmail)
      .maybeSingle();

    // Always return same response regardless of email existence
    if (!profile) {
      return new Response(
        JSON.stringify({ 
          success: true,
          message: 'Nếu email tồn tại, yêu cầu đã được gửi đến admin' 
        }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Check if there's already a pending request for this user
    const { data: existingRequest } = await supabaseAdmin
      .from('password_reset_requests')
      .select('id')
      .eq('user_id', profile.id)
      .eq('status', 'pending')
      .maybeSingle();

    if (existingRequest) {
      return new Response(
        JSON.stringify({ 
          error: 'Bạn đã có một yêu cầu đang chờ xử lý. Vui lòng đợi admin xem xét.' 
        }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Create password reset request
    const { error: insertError } = await supabaseAdmin
      .from('password_reset_requests')
      .insert({
        user_id: profile.id,
        user_email: normalizedEmail,
        user_name: profile.full_name || normalizedEmail,
        status: 'pending',
      });

    if (insertError) {
      console.error('Error creating request:', insertError);
      return new Response(
        JSON.stringify({ error: 'Có lỗi xảy ra khi tạo yêu cầu' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    return new Response(
      JSON.stringify({ 
        success: true,
        message: 'Nếu email tồn tại, yêu cầu đã được gửi đến admin' 
      }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('Error in submit-password-reset-request function:', error);
    return new Response(
      JSON.stringify({ error: (error as Error).message || 'Unknown error' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});