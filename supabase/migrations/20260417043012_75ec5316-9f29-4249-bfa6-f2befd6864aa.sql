-- Create event ticket tiers table
CREATE TABLE public.event_ticket_tiers (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  event_id UUID NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  ticket_template_url TEXT,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_event_ticket_tiers_event_id ON public.event_ticket_tiers(event_id);

ALTER TABLE public.event_ticket_tiers ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can view ticket tiers"
ON public.event_ticket_tiers FOR SELECT
USING (true);

CREATE POLICY "Admins can insert ticket tiers"
ON public.event_ticket_tiers FOR INSERT
WITH CHECK (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'superadmin'::app_role));

CREATE POLICY "Admins can update ticket tiers"
ON public.event_ticket_tiers FOR UPDATE
USING (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'superadmin'::app_role));

CREATE POLICY "Admins can delete ticket tiers"
ON public.event_ticket_tiers FOR DELETE
USING (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'superadmin'::app_role));

CREATE TRIGGER update_event_ticket_tiers_updated_at
BEFORE UPDATE ON public.event_ticket_tiers
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Add tier_id to tickets
ALTER TABLE public.tickets
ADD COLUMN tier_id UUID REFERENCES public.event_ticket_tiers(id) ON DELETE SET NULL;

CREATE INDEX idx_tickets_tier_id ON public.tickets(tier_id);