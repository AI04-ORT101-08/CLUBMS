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

const EDITABLE_FIELDS = [
  "name", "expires_at", "is_active", "contact_phone", "logo_url",
  "brand_color", "plan", "max_events", "max_tickets_per_month",
  "sender_email_name", "notes", "slug",
] as const;

function slugify(s: string) {
  return s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "").slice(0, 40);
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

    const logAudit = async (tenant_id: string | null, action: string, details: Record<string, unknown> = {}) => {
      await admin.from("tenant_audit_log").insert({
        tenant_id, actor_user_id: user.id, actor_email: user.email, action, details,
      });
    };

    const body = await req.json();
    const { action } = body;

    if (action === "list") {
      const { data, error } = await admin.from("tenants").select("*").order("created_at", { ascending: false });
      if (error) throw error;
      // Fetch usage for each tenant (parallel)
      const withUsage = await Promise.all((data ?? []).map(async (t: any) => {
        const { data: usage } = await admin.rpc("tenant_usage_stats", { _tenant_id: t.id });
        return { ...t, usage };
      }));
      return json({ tenants: withUsage });
    }

    if (action === "get_usage") {
      const { data, error } = await admin.rpc("tenant_usage_stats", { _tenant_id: body.id });
      if (error) throw error;
      return json({ usage: data });
    }

    if (action === "audit_log") {
      const { data, error } = await admin
        .from("tenant_audit_log").select("*")
        .eq("tenant_id", body.id).order("created_at", { ascending: false }).limit(100);
      if (error) throw error;
      return json({ logs: data });
    }

    if (action === "create") {
      const { name, email, password, expires_at, plan, max_events, max_tickets_per_month,
        contact_phone, sender_email_name, notes } = body;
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
        .insert({
          name, owner_email: email, owner_user_id: newUserId, expires_at,
          slug: slugify(name) + "-" + Math.random().toString(36).slice(2, 6),
          plan: plan ?? "standard",
          max_events: max_events ?? null,
          max_tickets_per_month: max_tickets_per_month ?? null,
          contact_phone: contact_phone ?? null,
          sender_email_name: sender_email_name ?? null,
          notes: notes ?? null,
        })
        .select()
        .single();
      if (tErr) {
        await admin.auth.admin.deleteUser(newUserId);
        return json({ error: tErr.message }, 400);
      }
      await logAudit(tenant.id, "create", { name, email, expires_at });
      return json({ tenant });
    }

    if (action === "update") {
      const { id } = body;
      if (!id) return json({ error: "Missing id" }, 400);
      const updates: Record<string, unknown> = {};
      for (const k of EDITABLE_FIELDS) if (body[k] !== undefined) updates[k] = body[k];
      const { data, error } = await admin.from("tenants").update(updates).eq("id", id).select().single();
      if (error) throw error;
      await logAudit(id, "update", updates);
      return json({ tenant: data });
    }

    if (action === "reset_password") {
      const { user_id, password } = body;
      const { error } = await admin.auth.admin.updateUserById(user_id, { password });
      if (error) throw error;
      const { data: t } = await admin.from("tenants").select("id").eq("owner_user_id", user_id).maybeSingle();
      await logAudit(t?.id ?? null, "reset_password", { user_id });
      return json({ ok: true });
    }

    if (action === "delete") {
      const { id, user_id } = body;
      await logAudit(id, "delete", { user_id });
      await admin.from("tenants").delete().eq("id", id);
      if (user_id) await admin.auth.admin.deleteUser(user_id);
      return json({ ok: true });
    }

    return json({ error: "Unknown action" }, 400);
  } catch (e) {
    return json({ error: (e as Error).message }, 500);
  }
});