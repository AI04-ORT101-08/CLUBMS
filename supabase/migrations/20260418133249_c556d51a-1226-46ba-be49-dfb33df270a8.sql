-- Add kiosk fields to events table
ALTER TABLE public.events
  ADD COLUMN IF NOT EXISTS kiosk_enabled boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS kiosk_password_hash text,
  ADD COLUMN IF NOT EXISTS kiosk_price numeric;

-- Drop old kiosk tables (cascade removes related FKs/policies)
DROP TABLE IF EXISTS public.kiosk_transactions CASCADE;
DROP TABLE IF EXISTS public.kiosks CASCADE;