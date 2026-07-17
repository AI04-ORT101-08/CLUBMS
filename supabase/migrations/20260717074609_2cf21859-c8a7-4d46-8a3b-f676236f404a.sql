
ALTER TABLE public.tenants
  ADD COLUMN IF NOT EXISTS slug text,
  ADD COLUMN IF NOT EXISTS contact_phone text,
  ADD COLUMN IF NOT EXISTS logo_url text,
  ADD COLUMN IF NOT EXISTS brand_color text,
  ADD COLUMN IF NOT EXISTS plan text NOT NULL DEFAULT 'standard',
  ADD COLUMN IF NOT EXISTS max_events int,
  ADD COLUMN IF NOT EXISTS max_tickets_per_month int,
  ADD COLUMN IF NOT EXISTS sender_email_name text,
  ADD COLUMN IF NOT EXISTS notes text;

CREATE UNIQUE INDEX IF NOT EXISTS tenants_slug_unique ON public.tenants(slug) WHERE slug IS NOT NULL;

UPDATE public.tenants
   SET slug = lower(regexp_replace(name, '[^a-zA-Z0-9]+', '-', 'g')) || '-' || substr(id::text, 1, 6)
 WHERE slug IS NULL;

CREATE TABLE IF NOT EXISTS public.tenant_audit_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid REFERENCES public.tenants(id) ON DELETE SET NULL,
  actor_user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  actor_email text,
  action text NOT NULL,
  details jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT ON public.tenant_audit_log TO authenticated;
GRANT ALL ON public.tenant_audit_log TO service_role;

ALTER TABLE public.tenant_audit_log ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Superadmin view audit log" ON public.tenant_audit_log;
CREATE POLICY "Superadmin view audit log" ON public.tenant_audit_log
  FOR SELECT TO authenticated
  USING (has_role(auth.uid(), 'superadmin'::app_role));

DROP POLICY IF EXISTS "Superadmin insert audit log" ON public.tenant_audit_log;
CREATE POLICY "Superadmin insert audit log" ON public.tenant_audit_log
  FOR INSERT TO authenticated
  WITH CHECK (has_role(auth.uid(), 'superadmin'::app_role));

CREATE INDEX IF NOT EXISTS idx_tenant_audit_log_tenant ON public.tenant_audit_log(tenant_id, created_at DESC);

CREATE OR REPLACE FUNCTION public.tenant_usage_stats(_tenant_id uuid)
RETURNS jsonb
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT jsonb_build_object(
    'events_count', (SELECT count(*) FROM public.events WHERE tenant_id = _tenant_id),
    'events_active', (SELECT count(*) FROM public.events WHERE tenant_id = _tenant_id AND status = 'active'),
    'tickets_count', (SELECT count(*) FROM public.tickets WHERE tenant_id = _tenant_id),
    'tickets_this_month', (SELECT count(*) FROM public.tickets WHERE tenant_id = _tenant_id AND created_at >= date_trunc('month', now())),
    'registrations_count', (SELECT count(*) FROM public.event_registrations WHERE tenant_id = _tenant_id),
    'revenue_this_month', (
      SELECT COALESCE(sum(total_amount), 0)
      FROM public.event_registrations
      WHERE tenant_id = _tenant_id
        AND payment_status = 'paid'
        AND created_at >= date_trunc('month', now())
    )
  )
$$;
