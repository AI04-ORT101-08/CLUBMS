ALTER TABLE public.events
  ADD COLUMN IF NOT EXISTS fpt_paid_ticket_price numeric,
  ADD COLUMN IF NOT EXISTS fpt_paid_ticket_quota integer;