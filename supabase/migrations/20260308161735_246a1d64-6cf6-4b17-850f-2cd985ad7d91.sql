
-- Donations table
CREATE TABLE public.donations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  amount numeric NOT NULL,
  transaction_code text,
  status text NOT NULL DEFAULT 'pending',
  paid_at timestamp with time zone,
  expires_at timestamp with time zone NOT NULL,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);

ALTER TABLE public.donations ENABLE ROW LEVEL SECURITY;

-- Users can create their own donations
CREATE POLICY "Users can create own donations" ON public.donations FOR INSERT
WITH CHECK (auth.uid() = user_id);

-- Users can view their own donations
CREATE POLICY "Users can view own donations" ON public.donations FOR SELECT
USING (auth.uid() = user_id);

-- Anyone can view paid donations (for leaderboard)
CREATE POLICY "Anyone can view paid donations" ON public.donations FOR SELECT
USING (status = 'paid');

-- Admins can manage all donations
CREATE POLICY "Admins can manage donations" ON public.donations FOR ALL
USING (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'superadmin'::app_role))
WITH CHECK (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'superadmin'::app_role));

-- Enable realtime for donations
ALTER PUBLICATION supabase_realtime ADD TABLE public.donations;
