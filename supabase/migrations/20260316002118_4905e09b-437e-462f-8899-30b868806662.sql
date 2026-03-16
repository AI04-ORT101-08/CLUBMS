
CREATE TABLE public.saucenao_usage_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL
);

ALTER TABLE public.saucenao_usage_log ENABLE ROW LEVEL SECURITY;

-- Anyone authenticated can insert (logging their own usage)
CREATE POLICY "Users can log their own usage"
  ON public.saucenao_usage_log FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id);

-- Anyone can read usage logs (needed for counting)
CREATE POLICY "Anyone can view usage logs"
  ON public.saucenao_usage_log FOR SELECT TO authenticated
  USING (true);

-- Allow edge function (service role) full access via default behavior

-- Enable realtime for live counter updates
ALTER PUBLICATION supabase_realtime ADD TABLE public.saucenao_usage_log;
