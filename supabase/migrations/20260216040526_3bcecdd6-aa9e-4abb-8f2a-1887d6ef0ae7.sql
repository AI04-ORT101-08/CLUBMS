
-- Wallet for virtual points
CREATE TABLE public.game_wallets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  balance numeric NOT NULL DEFAULT 1000,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(user_id)
);

ALTER TABLE public.game_wallets ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own wallet" ON public.game_wallets FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can update their own wallet" ON public.game_wallets FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "Users can insert their own wallet" ON public.game_wallets FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Superadmins can manage all wallets" ON public.game_wallets FOR ALL USING (has_role(auth.uid(), 'superadmin'::app_role)) WITH CHECK (has_role(auth.uid(), 'superadmin'::app_role));

-- Game rooms created by superadmin
CREATE TABLE public.game_rooms (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  status text NOT NULL DEFAULT 'waiting', -- waiting, betting, rolling, finished
  created_by uuid REFERENCES auth.users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.game_rooms ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone authenticated can view rooms" ON public.game_rooms FOR SELECT USING (auth.uid() IS NOT NULL);
CREATE POLICY "Superadmins can create rooms" ON public.game_rooms FOR INSERT WITH CHECK (has_role(auth.uid(), 'superadmin'::app_role));
CREATE POLICY "Superadmins can update rooms" ON public.game_rooms FOR UPDATE USING (has_role(auth.uid(), 'superadmin'::app_role));
CREATE POLICY "Superadmins can delete rooms" ON public.game_rooms FOR DELETE USING (has_role(auth.uid(), 'superadmin'::app_role));

-- Game rounds
CREATE TABLE public.game_rounds (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id uuid NOT NULL REFERENCES public.game_rooms(id) ON DELETE CASCADE,
  round_number integer NOT NULL DEFAULT 1,
  dice1 integer,
  dice2 integer,
  dice3 integer,
  total integer,
  result text, -- 'tai' or 'xiu'
  status text NOT NULL DEFAULT 'betting', -- betting, rolling, completed
  created_at timestamptz NOT NULL DEFAULT now(),
  completed_at timestamptz
);

ALTER TABLE public.game_rounds ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone authenticated can view rounds" ON public.game_rounds FOR SELECT USING (auth.uid() IS NOT NULL);
CREATE POLICY "Superadmins can create rounds" ON public.game_rounds FOR INSERT WITH CHECK (has_role(auth.uid(), 'superadmin'::app_role));
CREATE POLICY "Superadmins can update rounds" ON public.game_rounds FOR UPDATE USING (has_role(auth.uid(), 'superadmin'::app_role));

-- Game bets
CREATE TABLE public.game_bets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  round_id uuid NOT NULL REFERENCES public.game_rounds(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id),
  bet_choice text NOT NULL, -- 'tai' or 'xiu'
  amount numeric NOT NULL,
  won boolean,
  payout numeric DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.game_bets ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own bets" ON public.game_bets FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can place bets" ON public.game_bets FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Superadmins can view all bets" ON public.game_bets FOR SELECT USING (has_role(auth.uid(), 'superadmin'::app_role));
CREATE POLICY "Superadmins can update bets" ON public.game_bets FOR UPDATE USING (has_role(auth.uid(), 'superadmin'::app_role));

-- Enable realtime
ALTER PUBLICATION supabase_realtime ADD TABLE public.game_rooms;
ALTER PUBLICATION supabase_realtime ADD TABLE public.game_rounds;
ALTER PUBLICATION supabase_realtime ADD TABLE public.game_bets;
ALTER PUBLICATION supabase_realtime ADD TABLE public.game_wallets;

-- Triggers for updated_at
CREATE TRIGGER update_game_wallets_updated_at BEFORE UPDATE ON public.game_wallets FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_game_rooms_updated_at BEFORE UPDATE ON public.game_rooms FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
