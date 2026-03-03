
CREATE TABLE public.space_chat_settings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  friend_id uuid NOT NULL,
  quick_emoji text NOT NULL DEFAULT '❤️',
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  UNIQUE(user_id, friend_id)
);

ALTER TABLE public.space_chat_settings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own chat settings"
ON public.space_chat_settings FOR SELECT
USING (auth.uid() = user_id OR auth.uid() = friend_id);

CREATE POLICY "Users can insert their own chat settings"
ON public.space_chat_settings FOR INSERT
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own chat settings"
ON public.space_chat_settings FOR UPDATE
USING (auth.uid() = user_id);
