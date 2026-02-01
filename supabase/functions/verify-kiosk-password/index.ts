import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { kioskId, password, type, action } = await req.json();

    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    // Handle password hashing for creation
    if (action === 'hash') {
      // For simplicity, we store password as-is
      // In production, use proper bcrypt hashing
      return new Response(
        JSON.stringify({ hash: password }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    if (!kioskId || !password) {
      return new Response(
        JSON.stringify({ error: 'ID and password are required' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Handle speaker verification
    if (type === 'speaker') {
      const { data: speaker, error: speakerError } = await supabase
        .from('speakers')
        .select('id, name, password_hash, is_active, banner_url')
        .eq('id', kioskId)
        .single();

      if (speakerError || !speaker) {
        console.error('Speaker not found:', speakerError);
        return new Response(
          JSON.stringify({ error: 'Speaker not found' }),
          { status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      if (!speaker.is_active) {
        return new Response(
          JSON.stringify({ error: 'Speaker is not active' }),
          { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      if (speaker.password_hash !== password) {
        console.log('Invalid password for speaker:', kioskId);
        return new Response(
          JSON.stringify({ valid: false, error: 'Invalid password' }),
          { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      console.log('Speaker verified successfully:', kioskId);
      return new Response(
        JSON.stringify({ 
          valid: true,
          success: true, 
          speaker: { 
            id: speaker.id, 
            name: speaker.name,
            banner_url: speaker.banner_url
          } 
        }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Default: Handle kiosk verification
    const { data: kiosk, error: kioskError } = await supabase
      .from('kiosks')
      .select('id, name, password_hash, is_active, ticket_price')
      .eq('id', kioskId)
      .single();

    if (kioskError || !kiosk) {
      console.error('Kiosk not found:', kioskError);
      return new Response(
        JSON.stringify({ error: 'Kiosk not found' }),
        { status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    if (!kiosk.is_active) {
      return new Response(
        JSON.stringify({ error: 'Kiosk is not active' }),
        { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    if (kiosk.password_hash !== password) {
      console.log('Invalid password for kiosk:', kioskId);
      return new Response(
        JSON.stringify({ error: 'Invalid password' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    console.log('Kiosk verified successfully:', kioskId);
    return new Response(
      JSON.stringify({ 
        success: true, 
        kiosk: { 
          id: kiosk.id, 
          name: kiosk.name,
          ticket_price: kiosk.ticket_price 
        } 
      }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('Error verifying:', error);
    return new Response(
      JSON.stringify({ error: 'Internal server error' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
