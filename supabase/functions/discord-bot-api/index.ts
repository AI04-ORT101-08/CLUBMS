import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  const url = new URL(req.url);
  const path = url.pathname.split("/").pop();

  const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const supabase = createClient(supabaseUrl, serviceKey);

  try {
    // GET /discord-bot-api?action=invite-url
    if (req.method === "GET") {
      const action = url.searchParams.get("action");

      if (action === "invite-url") {
        const clientId = Deno.env.get("DISCORD_CLIENT_ID") || "YOUR_BOT_CLIENT_ID";
        const inviteUrl = `https://discord.com/oauth2/authorize?client_id=${clientId}&scope=bot&permissions=2147483648`;
        return new Response(JSON.stringify({ url: inviteUrl }), {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      if (action === "bot-logs") {
        const { data, error } = await supabase
          .from("discord_links")
          .select("*")
          .not("linked_at", "is", null)
          .order("linked_at", { ascending: false })
          .limit(50);

        return new Response(JSON.stringify({ logs: data || [] }), {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      return new Response(JSON.stringify({ error: "Unknown action" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // POST requests
    if (req.method === "POST") {
      const body = await req.json();
      const action = body.action;

      // Generate login link - called by Discord bot
      if (action === "generate-login-link") {
        const { discordUserId, discordUsername } = body;
        if (!discordUserId) {
          return new Response(
            JSON.stringify({ error: "discordUserId is required" }),
            { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
          );
        }

        const state = crypto.randomUUID();
        const expiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString(); // 10 min

        // Upsert: if discord user already has a pending state, update it
        const { error } = await supabase.from("discord_links").upsert(
          {
            discord_user_id: discordUserId,
            discord_username: discordUsername || null,
            login_state: state,
            login_state_expires_at: expiresAt,
            user_id: "00000000-0000-0000-0000-000000000000", // placeholder until login
            updated_at: new Date().toISOString(),
          },
          { onConflict: "discord_user_id" }
        );

        if (error) {
          return new Response(JSON.stringify({ error: error.message }), {
            status: 500,
            headers: { ...corsHeaders, "Content-Type": "application/json" },
          });
        }

        const siteUrl = Deno.env.get("SITE_URL") || "https://miraijc.lovable.app";
        const loginUrl = `${siteUrl}/auth/discord?state=${state}`;

        return new Response(JSON.stringify({ loginUrl, state }), {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      // Discord login - called by frontend /auth/discord page
      if (action === "discord-login") {
        const { state, email, password } = body;
        if (!state || !email || !password) {
          return new Response(
            JSON.stringify({ error: "state, email, password are required" }),
            { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
          );
        }

        // Verify state exists and not expired
        const { data: linkData, error: linkError } = await supabase
          .from("discord_links")
          .select("*")
          .eq("login_state", state)
          .single();

        if (linkError || !linkData) {
          return new Response(
            JSON.stringify({ error: "Invalid or expired state" }),
            { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
          );
        }

        if (new Date(linkData.login_state_expires_at) < new Date()) {
          return new Response(
            JSON.stringify({ error: "Login link has expired" }),
            { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
          );
        }

        // Try to sign in with Supabase Auth
        const { data: authData, error: authError } = await supabase.auth.signInWithPassword({
          email,
          password,
        });

        if (authError || !authData.user) {
          return new Response(
            JSON.stringify({ error: "Invalid credentials" }),
            { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
          );
        }

        // Get profile name
        const { data: profile } = await supabase
          .from("profiles")
          .select("full_name, email")
          .eq("id", authData.user.id)
          .single();

        const displayName = profile?.full_name || profile?.email || email;

        // Update discord link with real user_id (keep login_state so bot can poll result)
        await supabase
          .from("discord_links")
          .update({
            user_id: authData.user.id,
            linked_at: new Date().toISOString(),
            login_state_expires_at: null,
            updated_at: new Date().toISOString(),
          })
          .eq("id", linkData.id);

        return new Response(
          JSON.stringify({
            success: true,
            discordUserId: linkData.discord_user_id,
            username: displayName,
            message: `Đăng nhập thành công: ${displayName}`,
          }),
          { headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      // Check login status - polled by Discord bot after generating link
      if (action === "check-login-status") {
        const { state } = body;
        const { data } = await supabase
          .from("discord_links")
          .select("*")
          .eq("login_state", state)
          .single();

        if (!data) {
          return new Response(
            JSON.stringify({ status: "expired" }),
            { headers: { ...corsHeaders, "Content-Type": "application/json" } }
          );
        }

        // Check if login completed (linked_at is set and user_id is not placeholder)
        if (data.linked_at && data.user_id !== "00000000-0000-0000-0000-000000000000") {
          // Get profile name
          const { data: profile } = await supabase
            .from("profiles")
            .select("full_name, email")
            .eq("id", data.user_id)
            .single();

          const displayName = profile?.full_name || profile?.email || "Unknown";

          // Clear login_state now that bot has received the result
          await supabase
            .from("discord_links")
            .update({ login_state: null })
            .eq("id", data.id);

          return new Response(
            JSON.stringify({
              status: "completed",
              discordUserId: data.discord_user_id,
              username: displayName,
            }),
            { headers: { ...corsHeaders, "Content-Type": "application/json" } }
          );
        }

        return new Response(
          JSON.stringify({ status: "pending" }),
          { headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      return new Response(JSON.stringify({ error: "Unknown action" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    return new Response("Method not allowed", { status: 405, headers: corsHeaders });
  } catch (err) {
    return new Response(JSON.stringify({ error: err.message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
