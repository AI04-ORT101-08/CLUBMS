ALTER TABLE public.space_posts ADD COLUMN is_ai_content boolean NOT NULL DEFAULT false;
ALTER TABLE public.space_posts ADD COLUMN is_sensitive boolean NOT NULL DEFAULT false;