ALTER TABLE public.events
  ADD COLUMN IF NOT EXISTS kiosk_ticket_template_url text,
  ADD COLUMN IF NOT EXISTS kiosk_ticket_background_color text;

ALTER TABLE public.tickets
  ADD COLUMN IF NOT EXISTS is_kiosk boolean NOT NULL DEFAULT false;

CREATE INDEX IF NOT EXISTS idx_tickets_is_kiosk ON public.tickets(is_kiosk) WHERE is_kiosk = true;