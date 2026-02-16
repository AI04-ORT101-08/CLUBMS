
-- Create event-specific balances table
CREATE TABLE public.game_event_balances (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  room_id UUID NOT NULL REFERENCES public.game_rooms(id) ON DELETE CASCADE,
  balance NUMERIC NOT NULL DEFAULT 10000,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(user_id, room_id)
);

ALTER TABLE public.game_event_balances ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own event balance"
ON public.game_event_balances FOR SELECT
USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own event balance"
ON public.game_event_balances FOR INSERT
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own event balance"
ON public.game_event_balances FOR UPDATE
USING (auth.uid() = user_id);

CREATE POLICY "Superadmins can manage all event balances"
ON public.game_event_balances FOR ALL
USING (has_role(auth.uid(), 'superadmin'::app_role))
WITH CHECK (has_role(auth.uid(), 'superadmin'::app_role));

CREATE POLICY "Admins can view all event balances"
ON public.game_event_balances FOR SELECT
USING (has_role(auth.uid(), 'admin'::app_role));

-- Enable realtime
ALTER PUBLICATION supabase_realtime ADD TABLE public.game_event_balances;
