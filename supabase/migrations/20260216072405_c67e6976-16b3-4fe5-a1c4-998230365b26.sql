
-- Add event mode columns to game_rooms
ALTER TABLE public.game_rooms
  ADD COLUMN mode text NOT NULL DEFAULT 'normal',
  ADD COLUMN max_rounds integer NULL,
  ADD COLUMN num_winners integer NULL,
  ADD COLUMN is_finished boolean NOT NULL DEFAULT false;

-- Table to track event winners
CREATE TABLE public.game_event_winners (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id uuid NOT NULL REFERENCES public.game_rooms(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  rank integer NOT NULL,
  final_balance numeric NOT NULL,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

ALTER TABLE public.game_event_winners ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone authenticated can view winners" ON public.game_event_winners
  FOR SELECT USING (auth.uid() IS NOT NULL);

CREATE POLICY "Superadmins can manage winners" ON public.game_event_winners
  FOR ALL USING (has_role(auth.uid(), 'superadmin'::app_role))
  WITH CHECK (has_role(auth.uid(), 'superadmin'::app_role));

CREATE POLICY "Admins can manage winners" ON public.game_event_winners
  FOR ALL USING (has_role(auth.uid(), 'admin'::app_role))
  WITH CHECK (has_role(auth.uid(), 'admin'::app_role));
