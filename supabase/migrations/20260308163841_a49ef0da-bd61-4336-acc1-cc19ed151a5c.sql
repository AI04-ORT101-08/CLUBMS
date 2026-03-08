
CREATE TABLE public.space_vouchers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  code text NOT NULL UNIQUE,
  discount_amount numeric NOT NULL DEFAULT 10000,
  event_id text NOT NULL,
  is_used boolean NOT NULL DEFAULT false,
  used_at timestamptz,
  used_for_registration_id uuid,
  expires_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.space_vouchers ENABLE ROW LEVEL SECURITY;

-- Users can view their own vouchers
CREATE POLICY "Users can view own vouchers"
  ON public.space_vouchers FOR SELECT
  USING (auth.uid() = user_id);

-- Users can update their own vouchers (for using them)
CREATE POLICY "Users can update own vouchers"
  ON public.space_vouchers FOR UPDATE
  USING (auth.uid() = user_id);

-- Service role / admins can insert vouchers
CREATE POLICY "Admins can manage vouchers"
  ON public.space_vouchers FOR ALL
  USING (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'superadmin'::app_role))
  WITH CHECK (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'superadmin'::app_role));

-- Authenticated users can insert their own vouchers (for self-grant on registration)
CREATE POLICY "Users can insert own vouchers"
  ON public.space_vouchers FOR INSERT
  WITH CHECK (auth.uid() = user_id);

-- Anyone can view voucher counts for leaderboard/stats
CREATE POLICY "Anyone can view used voucher stats"
  ON public.space_vouchers FOR SELECT
  USING (is_used = true);
