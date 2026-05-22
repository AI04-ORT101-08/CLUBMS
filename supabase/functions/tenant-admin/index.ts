import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY")!;

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) return json({ error: "Missing auth" }, 401);

    const userClient = createClient(SUPABASE_URL, ANON_KEY, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: { user } } = await userClient.auth.getUser();
    if (!user) return json({ error: "Unauthorized" }, 401);

    const admin = createClient(SUPABASE_URL, SERVICE_KEY);

    // Verify caller is superadmin
    const { data: roleRow } = await admin
      .from("user_roles")
      .select("role")
      .eq("user_id", user.id)
      .eq("role", "superadmin")
      .maybeSingle();
    if (!roleRow) return json({ error: "Permission denied" }, 403);

    const body = await req.json();
    const { action } = body;

    if (action === "list") {
      const { data, error } = await admin.from("tenants").select("*").order("created_at", { ascending: false });
      if (error) throw error;
      return json({ tenants: data });
    }

    if (action === "create") {
      const { name, email, password, expires_at } = body;
      if (!name || !email || !password || !expires_at) return json({ error: "Missing fields" }, 400);

      // Create auth user
      const { data: created, error: cErr } = await admin.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
        user_metadata: { full_name: name, tenant: true },
      });
      if (cErr) return json({ error: cErr.message }, 400);
      const newUserId = created.user!.id;

      // Assign tenant_admin role
      const { error: rErr } = await admin.from("user_roles").insert({ user_id: newUserId, role: "tenant_admin" });
      if (rErr) {
        await admin.auth.admin.deleteUser(newUserId);
        return json({ error: rErr.message }, 400);
      }

      // Create tenant row
      const { data: tenant, error: tErr } = await admin
        .from("tenants")
        .insert({ name, owner_email: email, owner_user_id: newUserId, expires_at })
        .select()
        .single();
      if (tErr) {
        await admin.auth.admin.deleteUser(newUserId);
        return json({ error: tErr.message }, 400);
      }
      return json({ tenant });
    }

    if (action === "update") {
      const { id, name, expires_at, is_active } = body;
      const updates: Record<string, unknown> = {};
      if (name !== undefined) updates.name = name;
      if (expires_at !== undefined) updates.expires_at = expires_at;
      if (is_active !== undefined) updates.is_active = is_active;
      const { data, error } = await admin.from("tenants").update(updates).eq("id", id).select().single();
      if (error) throw error;
      return json({ tenant: data });
    }

    if (action === "reset_password") {
      const { user_id, password } = body;
      const { error } = await admin.auth.admin.updateUserById(user_id, { password });
      if (error) throw error;
      return json({ ok: true });
    }

    if (action === "delete") {
      const { id, user_id } = body;
      await admin.from("tenants").delete().eq("id", id);
      if (user_id) await admin.auth.admin.deleteUser(user_id);
      return json({ ok: true });
    }

    return json({ error: "Unknown action" }, 400);
  } catch (e) {
    return json({ error: (e as Error).message }, 500);
  }
});