import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
};

const MANGADEX_API = "https://api.mangadex.org";
const RATE_LIMIT_30S = 4;
const RATE_LIMIT_24H = 100;

function getSupabaseAdmin() {
  return createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
  );
}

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

    const { action, query, offset, imageUrl, imageBase64 } = await req.json();

    if (action === "daily") {
      const url = `${MANGADEX_API}/manga?limit=1&offset=${offset || 0}&includes[]=cover_art&contentRating[]=safe&contentRating[]=suggestive&order[followedCount]=desc`;
      const response = await fetch(url, { headers: { "User-Agent": "MiraiSpace/1.0" } });
      const data = await response.json();
      return new Response(JSON.stringify(data), {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (action === "search") {
      const url = `${MANGADEX_API}/manga?title=${encodeURIComponent(query || "")}&limit=10&includes[]=cover_art&contentRating[]=safe&contentRating[]=suggestive&contentRating[]=erotica&order[relevance]=desc`;
      const response = await fetch(url, { headers: { "User-Agent": "MiraiSpace/1.0" } });
      const data = await response.json();
      return new Response(JSON.stringify(data), {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Return current usage stats
    if (action === "saucenao_usage") {
      const sb = getSupabaseAdmin();
      const now = new Date();
      const thirtySecsAgo = new Date(now.getTime() - 30000).toISOString();
      const twentyFourHoursAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000).toISOString();

      const [r30s, r24h] = await Promise.all([
        sb.from("saucenao_usage_log").select("id", { count: "exact", head: true }).gte("created_at", thirtySecsAgo),
        sb.from("saucenao_usage_log").select("id", { count: "exact", head: true }).gte("created_at", twentyFourHoursAgo),
      ]);

      return new Response(JSON.stringify({
        used_30s: r30s.count || 0,
        used_24h: r24h.count || 0,
        limit_30s: RATE_LIMIT_30S,
        limit_24h: RATE_LIMIT_24H,
        remaining_30s: Math.max(0, RATE_LIMIT_30S - (r30s.count || 0)),
        remaining_24h: Math.max(0, RATE_LIMIT_24H - (r24h.count || 0)),
      }), {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (action === "saucenao") {
      const apiKey = Deno.env.get("SAUCENAO_API_KEY");
      if (!apiKey) {
        return new Response(JSON.stringify({ error: "SauceNAO API key not configured", results: [] }), {
          status: 200,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      // Rate limit check
      const sb = getSupabaseAdmin();
      const now = new Date();
      const thirtySecsAgo = new Date(now.getTime() - 30000).toISOString();
      const twentyFourHoursAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000).toISOString();

      const [r30s, r24h] = await Promise.all([
        sb.from("saucenao_usage_log").select("id", { count: "exact", head: true }).gte("created_at", thirtySecsAgo),
        sb.from("saucenao_usage_log").select("id", { count: "exact", head: true }).gte("created_at", twentyFourHoursAgo),
      ]);

      const used30s = r30s.count || 0;
      const used24h = r24h.count || 0;

      if (used30s >= RATE_LIMIT_30S) {
        return new Response(JSON.stringify({
          error: "Hệ thống đã đạt giới hạn 4 lần/30 giây. Vui lòng chờ vài giây rồi thử lại.",
          rateLimited: true,
          remaining_30s: 0,
          remaining_24h: Math.max(0, RATE_LIMIT_24H - used24h),
          results: [],
        }), {
          status: 200,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      if (used24h >= RATE_LIMIT_24H) {
        return new Response(JSON.stringify({
          error: "Hệ thống đã đạt giới hạn 100 lần/ngày. Vui lòng quay lại sau 24 giờ.",
          rateLimited: true,
          remaining_30s: Math.max(0, RATE_LIMIT_30S - used30s),
          remaining_24h: 0,
          results: [],
        }), {
          status: 200,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      let sauceData;

      if (imageBase64) {
        const binaryData = Uint8Array.from(atob(imageBase64), c => c.charCodeAt(0));
        const formData = new FormData();
        formData.append("api_key", apiKey);
        formData.append("db", "999");
        formData.append("output_type", "2");
        formData.append("numres", "10");
        formData.append("file", new Blob([binaryData], { type: "image/png" }), "image.png");
        
        const sauceRes = await fetch("https://saucenao.com/search.php", {
          method: "POST",
          body: formData,
        });
        sauceData = await sauceRes.json();
      } else if (imageUrl) {
        const sauceUrl = `https://saucenao.com/search.php?api_key=${apiKey}&db=999&output_type=2&numres=10&url=${encodeURIComponent(imageUrl)}`;
        const sauceRes = await fetch(sauceUrl);
        sauceData = await sauceRes.json();
      } else {
        return new Response(JSON.stringify({ error: "imageUrl or imageBase64 is required", results: [] }), {
          status: 200,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      // Log usage after successful API call
      const authHeader = req.headers.get("authorization");
      let userId = null;
      if (authHeader) {
        const userClient = createClient(
          Deno.env.get("SUPABASE_URL")!,
          Deno.env.get("SUPABASE_ANON_KEY")!,
          { global: { headers: { authorization: authHeader } } }
        );
        const { data: { user } } = await userClient.auth.getUser();
        userId = user?.id || null;
      }
      await sb.from("saucenao_usage_log").insert({ user_id: userId });

      // Check for API errors
      if (sauceData?.header?.status < 0) {
        return new Response(JSON.stringify({ 
          error: sauceData.header.message || "SauceNAO API error",
          results: [] 
        }), {
          status: 200,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      // Include remaining counts in response
      return new Response(JSON.stringify({
        ...sauceData,
        remaining_30s: Math.max(0, RATE_LIMIT_30S - used30s - 1),
        remaining_24h: Math.max(0, RATE_LIMIT_24H - used24h - 1),
      }), {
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
