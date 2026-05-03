
-- Create kiosk_sessions table
CREATE TABLE public.kiosk_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id uuid NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
  device_id text NOT NULL,
  ip_address text,
  device_info text,
  last_heartbeat timestamp with time zone NOT NULL DEFAULT now(),
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  UNIQUE(event_id, device_id)
);

ALTER TABLE public.kiosk_sessions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can view all kiosk sessions"
ON public.kiosk_sessions FOR SELECT
USING (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'superadmin'::app_role));

CREATE POLICY "Admins can delete kiosk sessions"
ON public.kiosk_sessions FOR DELETE
USING (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'superadmin'::app_role));

CREATE POLICY "Anyone can upsert kiosk sessions"
ON public.kiosk_sessions FOR INSERT
WITH CHECK (true);

CREATE POLICY "Anyone can update kiosk sessions"
ON public.kiosk_sessions FOR UPDATE
USING (true);

-- Add kiosk_device_id to event_registrations to link transactions to devices
ALTER TABLE public.event_registrations ADD COLUMN kiosk_device_id text;

-- Enable realtime for kiosk_sessions
ALTER PUBLICATION supabase_realtime ADD TABLE public.kiosk_sessions;
