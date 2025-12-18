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
    const { kioskId, password } = await req.json();

    if (!kioskId || !password) {
      return new Response(
        JSON.stringify({ error: 'Kiosk ID and password are required' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    // Get the kiosk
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

    // Simple password comparison (stored as plain text for simplicity)
    // In production, you'd want to use proper hashing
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
    console.error('Error verifying kiosk:', error);
    return new Response(
      JSON.stringify({ error: 'Internal server error' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
