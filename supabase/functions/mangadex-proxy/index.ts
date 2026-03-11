import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
};

const MANGADEX_API = "https://api.mangadex.org";

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    // Handle GET requests for cover image proxy
    if (req.method === 'GET') {
      const url = new URL(req.url);
      const coverUrl = url.searchParams.get('cover');
      if (coverUrl && coverUrl.startsWith('https://uploads.mangadex.org/')) {
        const imgRes = await fetch(coverUrl, {
          headers: { "User-Agent": "MiraiSpace/1.0", "Referer": "https://mangadex.org/" },
        });
        const imgData = await imgRes.arrayBuffer();
        return new Response(imgData, {
          status: 200,
          headers: {
            ...corsHeaders,
            "Content-Type": imgRes.headers.get("Content-Type") || "image/jpeg",
            "Cache-Control": "public, max-age=86400",
          },
        });
      }
      return new Response(JSON.stringify({ error: "Invalid cover URL" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { action, query, offset, imageUrl } = await req.json();

    if (action === "daily") {
      const url = `${MANGADEX_API}/manga?limit=1&offset=${offset || 0}&includes[]=cover_art&contentRating[]=safe&contentRating[]=suggestive&order[followedCount]=desc`;
      const response = await fetch(url, {
        headers: { "User-Agent": "MiraiSpace/1.0" },
      });
      const data = await response.json();
      return new Response(JSON.stringify(data), {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (action === "search") {
      const url = `${MANGADEX_API}/manga?title=${encodeURIComponent(query || "")}&limit=10&includes[]=cover_art&contentRating[]=safe&contentRating[]=suggestive&contentRating[]=erotica&order[relevance]=desc`;
      const response = await fetch(url, {
        headers: { "User-Agent": "MiraiSpace/1.0" },
      });
      const data = await response.json();
      return new Response(JSON.stringify(data), {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (action === "saucenao") {
      const apiKey = Deno.env.get("SAUCENAO_API_KEY");
      if (!apiKey) {
        return new Response(JSON.stringify({ error: "SauceNAO API key not configured" }), {
          status: 500,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      if (!imageUrl) {
        return new Response(JSON.stringify({ error: "imageUrl is required" }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      // SauceNAO API - db=37 for MangaDex, db=999 for all
      const sauceUrl = `https://saucenao.com/search.php?api_key=${apiKey}&db=999&output_type=2&numres=10&url=${encodeURIComponent(imageUrl)}`;
      const sauceRes = await fetch(sauceUrl);
      const sauceData = await sauceRes.json();
      return new Response(JSON.stringify(sauceData), {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    return new Response(JSON.stringify({ error: "Invalid action" }), {
      status: 400,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    return new Response(JSON.stringify({ error: message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
