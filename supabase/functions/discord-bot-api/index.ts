import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const jsonHeaders = {
  ...corsHeaders,
  "Content-Type": "application/json",
};

const PLACEHOLDER_USER_ID = "00000000-0000-0000-0000-000000000000";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  const url = new URL(req.url);
  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY") ?? Deno.env.get("SUPABASE_PUBLISHABLE_KEY");

  if (!supabaseUrl || !serviceKey || !anonKey) {
    return new Response(JSON.stringify({ error: "Missing server configuration" }), {
      status: 500,
      headers: jsonHeaders,
    });
  }

  const adminSupabase = createClient(supabaseUrl, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const authSupabase = createClient(supabaseUrl, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  try {
    if (req.method === "GET") {
      const action = url.searchParams.get("action");

      if (action === "invite-url") {
        const clientId = Deno.env.get("DISCORD_CLIENT_ID") || "1484191012808032416";
        const inviteUrl = `https://discord.com/oauth2/authorize?client_id=${clientId}&permissions=2150696960&integration_type=0&scope=bot+applications.commands`;

        return new Response(JSON.stringify({ url: inviteUrl }), {
          headers: jsonHeaders,
        });
      }

      if (action === "bot-logs") {
        const { data, error } = await adminSupabase
          .from("discord_links")
          .select("*")
          .not("linked_at", "is", null)
          .order("linked_at", { ascending: false })
          .limit(50);

        if (error) {
          return new Response(JSON.stringify({ error: error.message }), {
            status: 500,
            headers: jsonHeaders,
          });
        }

        return new Response(JSON.stringify({ logs: data || [] }), {
          headers: jsonHeaders,
        });
      }

      if (action === "my-discord") {
        const userId = url.searchParams.get("user_id");
        if (!userId) {
          return new Response(JSON.stringify({ error: "user_id is required" }), {
            status: 400, headers: jsonHeaders,
          });
        }

        const { data } = await adminSupabase
          .from("discord_links")
          .select("discord_user_id, discord_username, linked_at")
          .eq("user_id", userId)
          .not("linked_at", "is", null)
          .maybeSingle();

        return new Response(JSON.stringify({ link: data || null }), {
          headers: jsonHeaders,
        });
      }

      if (action === "bot-servers") {
        const { data } = await adminSupabase
          .from("discord_bot_data")
          .select("data, updated_at")
          .eq("data_type", "servers")
          .maybeSingle();

        return new Response(JSON.stringify({ servers: data?.data || [], updated_at: data?.updated_at || null }), {
          headers: jsonHeaders,
        });
      }

      return new Response(JSON.stringify({ error: "Unknown action" }), {
        status: 400,
        headers: jsonHeaders,
      });
    }

    if (req.method === "POST") {
      const body = await req.json();
      const action = body.action;

      if (action === "generate-login-link") {
        const { discordUserId, discordUsername } = body;

        if (!discordUserId) {
          return new Response(JSON.stringify({ error: "discordUserId is required" }), {
            status: 400,
            headers: jsonHeaders,
          });
        }

        const state = crypto.randomUUID();
        const now = new Date().toISOString();
        const expiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString();

        const { error } = await adminSupabase.from("discord_links").upsert(
          {
            discord_user_id: discordUserId,
            discord_username: discordUsername || null,
            login_state: state,
            login_state_expires_at: expiresAt,
            linked_at: null,
            user_id: PLACEHOLDER_USER_ID,
            updated_at: now,
          },
          { onConflict: "discord_user_id" }
        );

        if (error) {
          return new Response(JSON.stringify({ error: error.message }), {
            status: 500,
            headers: jsonHeaders,
          });
        }

        const siteUrl = Deno.env.get("SITE_URL") || "https://miraijc.lovable.app";
        const loginUrl = `${siteUrl}/auth/discord?state=${state}`;

        return new Response(JSON.stringify({ loginUrl, state }), {
          headers: jsonHeaders,
        });
      }

      if (action === "discord-login") {
        const { state, email, password } = body;

        if (!state || !email || !password) {
          return new Response(JSON.stringify({ error: "state, email, password are required" }), {
            status: 400,
            headers: jsonHeaders,
          });
        }

        const { data: linkData, error: linkError } = await adminSupabase
          .from("discord_links")
          .select("*")
          .eq("login_state", state)
          .maybeSingle();

        if (linkError || !linkData) {
          return new Response(JSON.stringify({ error: "Invalid or expired state" }), {
            status: 400,
            headers: jsonHeaders,
          });
        }

        if (
          !linkData.login_state_expires_at ||
          new Date(linkData.login_state_expires_at) < new Date()
        ) {
          return new Response(JSON.stringify({ error: "Login link has expired" }), {
            status: 400,
            headers: jsonHeaders,
          });
        }

        const { data: authData, error: authError } = await authSupabase.auth.signInWithPassword({
          email,
          password,
        });

        if (authError || !authData.user) {
          return new Response(JSON.stringify({ error: "Invalid credentials" }), {
            status: 401,
            headers: jsonHeaders,
          });
        }

        const { data: profile } = await adminSupabase
          .from("profiles")
          .select("full_name, email")
          .eq("id", authData.user.id)
          .maybeSingle();

        const displayName = profile?.full_name || profile?.email || email;

        const { error: updateError } = await adminSupabase
          .from("discord_links")
          .update({
            user_id: authData.user.id,
            linked_at: new Date().toISOString(),
            login_state_expires_at: null,
            updated_at: new Date().toISOString(),
          })
          .eq("id", linkData.id);

        if (updateError) {
          console.error("Failed to finalize discord login", updateError);
          return new Response(JSON.stringify({ error: "Không thể hoàn tất liên kết tài khoản" }), {
            status: 500,
            headers: jsonHeaders,
          });
        }

        return new Response(
          JSON.stringify({
            success: true,
            discordUserId: linkData.discord_user_id,
            username: displayName,
            message: `Đăng nhập thành công: ${displayName}`,
          }),
          { headers: jsonHeaders }
        );
      }

      if (action === "check-login-status") {
        const { state, discordUserId } = body;

        if (!state && !discordUserId) {
          return new Response(JSON.stringify({ error: "state or discordUserId is required" }), {
            status: 400,
            headers: jsonHeaders,
          });
        }

        let linkData = null;

        if (state) {
          const { data } = await adminSupabase
            .from("discord_links")
            .select("*")
            .eq("login_state", state)
            .maybeSingle();

          linkData = data;
        }

        if (!linkData && discordUserId) {
          const { data } = await adminSupabase
            .from("discord_links")
            .select("*")
            .eq("discord_user_id", discordUserId)
            .order("updated_at", { ascending: false })
            .limit(1)
            .maybeSingle();

          linkData = data;
        }

        if (!linkData) {
          return new Response(JSON.stringify({ status: "expired" }), {
            headers: jsonHeaders,
          });
        }

        if (linkData.user_id !== PLACEHOLDER_USER_ID && linkData.linked_at) {
          const { data: profile } = await adminSupabase
            .from("profiles")
            .select("full_name, email")
            .eq("id", linkData.user_id)
            .maybeSingle();

          const displayName = profile?.full_name || profile?.email || linkData.discord_username || "Unknown";

          const { error: clearStateError } = await adminSupabase
            .from("discord_links")
            .update({ login_state: null, updated_at: new Date().toISOString() })
            .eq("id", linkData.id);

          if (clearStateError) {
            console.error("Failed to clear login state", clearStateError);
          }

          return new Response(
            JSON.stringify({
              status: "completed",
              discordUserId: linkData.discord_user_id,
              username: displayName,
            }),
            { headers: jsonHeaders }
          );
        }

        if (
          linkData.login_state_expires_at &&
          new Date(linkData.login_state_expires_at) < new Date()
        ) {
          return new Response(JSON.stringify({ status: "expired" }), {
            headers: jsonHeaders,
          });
        }

        return new Response(JSON.stringify({ status: "pending" }), {
          headers: jsonHeaders,
        });
      }

      if (action === "sync-bot-data") {
        const { dataType, data: syncData } = body;
        if (!dataType || !syncData) {
          return new Response(JSON.stringify({ error: "dataType and data are required" }), {
            status: 400, headers: jsonHeaders,
          });
        }

        const { error } = await adminSupabase
          .from("discord_bot_data")
          .upsert({
            data_type: dataType,
            data: syncData,
            updated_at: new Date().toISOString(),
          }, { onConflict: "data_type" });

        if (error) {
          return new Response(JSON.stringify({ error: error.message }), {
            status: 500, headers: jsonHeaders,
          });
        }

        return new Response(JSON.stringify({ success: true }), { headers: jsonHeaders });
      }

      if (action === "unlink-discord") {
        const { userId } = body;
        if (!userId) {
          return new Response(JSON.stringify({ error: "userId is required" }), {
            status: 400, headers: jsonHeaders,
          });
        }

        const { error } = await adminSupabase
          .from("discord_links")
          .delete()
          .eq("user_id", userId);

        if (error) {
          return new Response(JSON.stringify({ error: error.message }), {
            status: 500, headers: jsonHeaders,
          });
        }

        return new Response(JSON.stringify({ success: true }), { headers: jsonHeaders });
      }

      return new Response(JSON.stringify({ error: "Unknown action" }), {
        status: 400,
        headers: jsonHeaders,
      });
    }

    return new Response("Method not allowed", { status: 405, headers: corsHeaders });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";

    return new Response(JSON.stringify({ error: message }), {
      status: 500,
      headers: jsonHeaders,
    });
  }
});
