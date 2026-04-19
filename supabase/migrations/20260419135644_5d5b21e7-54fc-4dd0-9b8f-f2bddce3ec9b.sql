ALTER TABLE public.events
  ADD COLUMN IF NOT EXISTS kiosk_allow_sepay boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS kiosk_allow_cash boolean NOT NULL DEFAULT true;