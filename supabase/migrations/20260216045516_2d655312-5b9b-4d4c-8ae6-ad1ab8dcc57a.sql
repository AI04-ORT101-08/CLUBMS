
-- Allow admins to view all game wallets
CREATE POLICY "Admins can view all wallets"
ON public.game_wallets FOR SELECT
USING (has_role(auth.uid(), 'admin'::app_role));

-- Allow admins to view all bets
CREATE POLICY "Admins can view all bets"
ON public.game_bets FOR SELECT
USING (has_role(auth.uid(), 'admin'::app_role));
