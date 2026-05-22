
-- 1. Add tenant_admin role
ALTER TYPE app_role ADD VALUE IF NOT EXISTS 'tenant_admin';

-- 2. Tenants table
CREATE TABLE IF NOT EXISTS public.tenants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  owner_email text NOT NULL UNIQUE,
  owner_user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE,
  expires_at timestamptz NOT NULL,
  is_active boolean NOT NULL DEFAULT true,
  sepay_api_token text,
  sepay_account_number text,
  sepay_bank_code text,
  sepay_account_holder text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.tenants ENABLE ROW LEVEL SECURITY;

CREATE TRIGGER tenants_updated_at
  BEFORE UPDATE ON public.tenants
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- 3. Helper functions
CREATE OR REPLACE FUNCTION public.get_user_tenant_id(_user_id uuid)
RETURNS uuid
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT id FROM public.tenants WHERE owner_user_id = _user_id AND is_active = true LIMIT 1
$$;

CREATE OR REPLACE FUNCTION public.is_tenant_expired(_tenant_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE((SELECT expires_at < now() OR NOT is_active FROM public.tenants WHERE id = _tenant_id), true)
$$;

-- 4. Policies on tenants table
CREATE POLICY "Superadmin manage tenants" ON public.tenants
  FOR ALL TO authenticated
  USING (has_role(auth.uid(), 'superadmin'))
  WITH CHECK (has_role(auth.uid(), 'superadmin'));

CREATE POLICY "Tenant owner views own tenant" ON public.tenants
  FOR SELECT TO authenticated
  USING (owner_user_id = auth.uid());

CREATE POLICY "Tenant owner updates own sepay config" ON public.tenants
  FOR UPDATE TO authenticated
  USING (owner_user_id = auth.uid())
  WITH CHECK (owner_user_id = auth.uid() AND NOT is_tenant_expired(id));

-- 5. Add tenant_id columns to relevant tables
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS tenant_id uuid REFERENCES public.tenants(id) ON DELETE CASCADE;
ALTER TABLE public.event_registrations ADD COLUMN IF NOT EXISTS tenant_id uuid REFERENCES public.tenants(id) ON DELETE CASCADE;
ALTER TABLE public.event_ticket_tiers ADD COLUMN IF NOT EXISTS tenant_id uuid REFERENCES public.tenants(id) ON DELETE CASCADE;
ALTER TABLE public.tickets ADD COLUMN IF NOT EXISTS tenant_id uuid REFERENCES public.tenants(id) ON DELETE CASCADE;
ALTER TABLE public.fpt_student_registrations ADD COLUMN IF NOT EXISTS tenant_id uuid REFERENCES public.tenants(id) ON DELETE CASCADE;
ALTER TABLE public.kiosk_sessions ADD COLUMN IF NOT EXISTS tenant_id uuid REFERENCES public.tenants(id) ON DELETE CASCADE;
ALTER TABLE public.ticket_sessions ADD COLUMN IF NOT EXISTS tenant_id uuid REFERENCES public.tenants(id) ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS idx_events_tenant ON public.events(tenant_id);
CREATE INDEX IF NOT EXISTS idx_event_registrations_tenant ON public.event_registrations(tenant_id);
CREATE INDEX IF NOT EXISTS idx_tickets_tenant ON public.tickets(tenant_id);
CREATE INDEX IF NOT EXISTS idx_fpt_student_tenant ON public.fpt_student_registrations(tenant_id);

-- 6. Restrictive policy: enforce tenant isolation across reads/writes
-- Anyone except superadmin can only access rows where tenant_id matches their tenant (or NULL for MiraiJC admin)
CREATE OR REPLACE FUNCTION public.can_access_tenant_row(_tenant_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    has_role(auth.uid(), 'superadmin')
    OR (
      _tenant_id IS NULL
      AND NOT EXISTS (SELECT 1 FROM public.tenants WHERE owner_user_id = auth.uid())
    )
    OR (
      _tenant_id IS NOT NULL
      AND _tenant_id = public.get_user_tenant_id(auth.uid())
    )
$$;

-- Apply restrictive policy on the 7 tables for ALL operations
DO $$
DECLARE
  tbl text;
BEGIN
  FOR tbl IN SELECT unnest(ARRAY['events','event_registrations','event_ticket_tiers','tickets','fpt_student_registrations','kiosk_sessions','ticket_sessions']) LOOP
    EXECUTE format($f$
      CREATE POLICY "tenant_isolation_%I" ON public.%I
        AS RESTRICTIVE
        FOR ALL
        TO authenticated
        USING (public.can_access_tenant_row(tenant_id))
        WITH CHECK (public.can_access_tenant_row(tenant_id))
    $f$, tbl, tbl);
  END LOOP;
END $$;

-- 7. Auto-assign tenant_id on insert for tenant_admin users
CREATE OR REPLACE FUNCTION public.assign_tenant_id_on_insert()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_tenant uuid;
BEGIN
  IF NEW.tenant_id IS NULL THEN
    v_tenant := public.get_user_tenant_id(auth.uid());
    IF v_tenant IS NOT NULL THEN
      NEW.tenant_id := v_tenant;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DO $$
DECLARE
  tbl text;
BEGIN
  FOR tbl IN SELECT unnest(ARRAY['events','event_registrations','event_ticket_tiers','tickets','fpt_student_registrations','kiosk_sessions','ticket_sessions']) LOOP
    EXECUTE format('CREATE TRIGGER assign_tenant_id_%I BEFORE INSERT ON public.%I FOR EACH ROW EXECUTE FUNCTION public.assign_tenant_id_on_insert()', tbl, tbl);
  END LOOP;
END $$;
