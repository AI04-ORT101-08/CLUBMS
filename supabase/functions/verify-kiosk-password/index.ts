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
    const body = await req.json();
    const { password, type, action } = body;
    // For backward-compatibility, accept either eventId or kioskId in the payload
    const eventId: string | undefined = body.eventId ?? body.kioskId;

    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    if (action === 'hash') {
      return new Response(
        JSON.stringify({ hash: password }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    if (!password || (!eventId && type !== 'speaker')) {
      return new Response(
        JSON.stringify({ error: 'ID and password are required' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Speaker verification (unchanged)
    if (type === 'speaker') {
      const { data: speaker, error: speakerError } = await supabase
        .from('speakers')
        .select('id, name, password_hash, is_active, banner_url')
        .eq('id', eventId!)
        .single();

      if (speakerError || !speaker) {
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
        return new Response(
          JSON.stringify({ valid: false, error: 'Invalid password' }),
          { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
      return new Response(
        JSON.stringify({
          valid: true,
          success: true,
          speaker: { id: speaker.id, name: speaker.name, banner_url: speaker.banner_url }
        }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Event-based kiosk verification
    const { data: event, error: eventError } = await supabase
      .from('events')
      .select('id, title, kiosk_enabled, kiosk_password_hash, kiosk_price, ticket_price, kiosk_allow_sepay, kiosk_allow_cash, thumbnail_url, event_date, location')
      .eq('id', eventId!)
      .single();

    if (eventError || !event) {
      return new Response(
        JSON.stringify({ error: 'Event not found' }),
        { status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    if (!event.kiosk_enabled || !event.kiosk_password_hash) {
      return new Response(
        JSON.stringify({ error: 'Kiosk is not enabled for this event' }),
        { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    if (event.kiosk_password_hash !== password) {
      return new Response(
        JSON.stringify({ valid: false, error: 'Invalid password' }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    return new Response(
      JSON.stringify({
        success: true,
        kiosk: {
          id: event.id,
          name: event.title,
          ticket_price: event.kiosk_price ?? event.ticket_price ?? 0,
          allow_sepay: (event as any).kiosk_allow_sepay !== false,
          allow_cash: (event as any).kiosk_allow_cash !== false,
          thumbnail_url: (event as any).thumbnail_url ?? null,
          event_date: (event as any).event_date ?? null,
          location: (event as any).location ?? null,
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
