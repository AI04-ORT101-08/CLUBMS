
-- Table to track active ticket viewing sessions (single device enforcement)
CREATE TABLE public.ticket_sessions (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  ticket_id UUID NOT NULL REFERENCES public.tickets(id) ON DELETE CASCADE,
  session_token TEXT NOT NULL UNIQUE,
  last_heartbeat TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  user_agent TEXT,
  ip_address TEXT
);

-- Index for fast lookups
CREATE INDEX idx_ticket_sessions_ticket_id ON public.ticket_sessions(ticket_id);
CREATE INDEX idx_ticket_sessions_token ON public.ticket_sessions(session_token);

-- Enable RLS
ALTER TABLE public.ticket_sessions ENABLE ROW LEVEL SECURITY;

-- Allow service role to manage (edge function uses service role)
-- Public can read their own session via token
CREATE POLICY "Anyone can view sessions by token"
  ON public.ticket_sessions FOR SELECT
  USING (true);

CREATE POLICY "Admins can manage sessions"
  ON public.ticket_sessions FOR ALL
  USING (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'superadmin'::app_role))
  WITH CHECK (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'superadmin'::app_role));

-- Add a view_token column to tickets for secure URL access
ALTER TABLE public.tickets ADD COLUMN view_token TEXT UNIQUE;
