import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

// Tries multiple known hosts because the original API moved/went down.
const API_BASES = [
  "https://wuwa.projektcode.com/api/v1",
  "https://wuwa-api.projektcode.com/v1",
];

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { endpoint } = await req.json();

    if (!endpoint || !endpoint.startsWith("/")) {
      return new Response(JSON.stringify({ error: "Invalid endpoint" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    let lastError: unknown = null;
    for (const base of API_BASES) {
      try {
        const res = await fetch(`${base}${endpoint}`, {
          headers: { "Accept": "application/json" },
        });
        if (!res.ok) { lastError = `Upstream ${res.status}`; continue; }
        const data = await res.json();
        return new Response(JSON.stringify(data), {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      } catch (err) {
        lastError = err;
        continue;
      }
    }

    console.error("WuWa proxy: all upstreams failed:", lastError);
    // Return a graceful empty payload so the UI can show "data unavailable"
    // instead of an unhandled 500 error.
    return new Response(
      JSON.stringify({ items: [], unavailable: true, error: "Upstream API unavailable" }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" }, status: 200 },
    );
  } catch (error) {
    console.error("WuWa proxy error:", error);
    return new Response(
      JSON.stringify({ items: [], unavailable: true, error: (error as Error).message }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  }
});
