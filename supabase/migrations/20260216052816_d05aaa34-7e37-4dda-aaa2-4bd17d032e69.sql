-- Ensure each user can only bet once per round
ALTER TABLE public.game_bets ADD CONSTRAINT unique_user_round_bet UNIQUE (round_id, user_id);