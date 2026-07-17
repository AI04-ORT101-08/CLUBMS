import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  const admin = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
  );

  try {
    const { data: tenants, error } = await admin
      .from("tenants")
      .select("id, name, owner_email, expires_at, is_active");
    if (error) throw error;

    const now = new Date();
    const warnings: any[] = [];
    const auditRows: any[] = [];

    for (const t of tenants ?? []) {
      if (!t.expires_at) continue;
      const exp = new Date(t.expires_at);
      const daysLeft = Math.ceil((exp.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));

      // Alert at 7, 3, 1 day(s) remaining, and on expiry day
      if ([7, 3, 1, 0].includes(daysLeft) && t.is_active) {
        warnings.push({ tenant: t.name, email: t.owner_email, daysLeft });
        auditRows.push({
          tenant_id: t.id,
          actor_email: "system",
          action: daysLeft <= 0 ? "expired" : "expiry_warning",
          details: { days_left: daysLeft, owner_email: t.owner_email },
        });
      }

      // Auto-disable if long expired (>7 days past)
      if (daysLeft < -7 && t.is_active) {
        await admin.from("tenants").update({ is_active: false }).eq("id", t.id);
        auditRows.push({
          tenant_id: t.id,
          actor_email: "system",
          action: "auto_disabled",
          details: { days_past_expiry: -daysLeft },
        });
      }
    }

    if (auditRows.length) {
      await admin.from("tenant_audit_log").insert(auditRows);
    }

    return new Response(
      JSON.stringify({ checked: tenants?.length ?? 0, warnings }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  } catch (e) {
    return new Response(JSON.stringify({ error: (e as Error).message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});