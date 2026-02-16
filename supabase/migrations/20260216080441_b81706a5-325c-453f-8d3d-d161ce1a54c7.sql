
-- Add room_id column to game_chat_messages
ALTER TABLE public.game_chat_messages ADD COLUMN room_id uuid REFERENCES public.game_rooms(id) ON DELETE CASCADE;

-- Create index for performance
CREATE INDEX idx_game_chat_messages_room_id ON public.game_chat_messages(room_id);
