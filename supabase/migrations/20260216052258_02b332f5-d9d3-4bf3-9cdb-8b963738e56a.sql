-- Allow admins to also create, update, delete game rooms
CREATE POLICY "Admins can create rooms"
ON public.game_rooms FOR INSERT
WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins can update rooms"
ON public.game_rooms FOR UPDATE
USING (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins can delete rooms"
ON public.game_rooms FOR DELETE
USING (has_role(auth.uid(), 'admin'::app_role));

-- Allow admins to create and update rounds
CREATE POLICY "Admins can create rounds"
ON public.game_rounds FOR INSERT
WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins can update rounds"
ON public.game_rounds FOR UPDATE
USING (has_role(auth.uid(), 'admin'::app_role));