
-- Table to store lucky wheel spin results (one per user per room)
CREATE TABLE public.game_spin_results (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  room_id UUID NOT NULL REFERENCES public.game_rooms(id) ON DELETE CASCADE,
  user_id UUID NOT NULL,
  prize_label TEXT NOT NULL,
  prize_value NUMERIC NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(room_id, user_id)
);

ALTER TABLE public.game_spin_results ENABLE ROW LEVEL SECURITY;

-- Users can insert their own spin result
CREATE POLICY "Users can insert their own spin result"
ON public.game_spin_results FOR INSERT
WITH CHECK (auth.uid() = user_id);

-- Users can view their own spin results
CREATE POLICY "Users can view their own spin results"
ON public.game_spin_results FOR SELECT
USING (auth.uid() = user_id);

-- Admins can view all spin results
CREATE POLICY "Admins can view all spin results"
ON public.game_spin_results FOR SELECT
USING (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'superadmin'::app_role));

-- No update/delete allowed for anyone
