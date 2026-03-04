ALTER TABLE public.space_chat_settings 
ADD COLUMN nickname_for_user text DEFAULT NULL,
ADD COLUMN nickname_for_friend text DEFAULT NULL;