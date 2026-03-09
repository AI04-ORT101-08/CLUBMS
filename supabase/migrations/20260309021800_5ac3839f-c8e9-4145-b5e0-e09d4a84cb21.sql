
-- Add audio_url and is_pinned columns to game_chat_messages
ALTER TABLE public.game_chat_messages
ADD COLUMN IF NOT EXISTS audio_url text,
ADD COLUMN IF NOT EXISTS is_pinned boolean NOT NULL DEFAULT false;
