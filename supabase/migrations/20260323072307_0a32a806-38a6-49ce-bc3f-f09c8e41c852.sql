
CREATE TABLE public.discord_bot_data (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  data_type text NOT NULL,
  data jsonb NOT NULL DEFAULT '{}',
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX idx_discord_bot_data_type ON public.discord_bot_data(data_type);

ALTER TABLE public.discord_bot_data ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Service role can manage bot data"
  ON public.discord_bot_data FOR ALL
  TO public
  USING (auth.role() = 'service_role')
  WITH CHECK (auth.role() = 'service_role');

CREATE POLICY "Authenticated users can view bot data"
  ON public.discord_bot_data FOR SELECT
  TO authenticated
  USING (true);

ALTER PUBLICATION supabase_realtime ADD TABLE public.discord_bot_data;
