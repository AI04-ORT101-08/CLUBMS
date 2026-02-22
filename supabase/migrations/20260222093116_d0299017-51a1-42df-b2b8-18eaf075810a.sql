
-- Add parent_id to space_comments for nested replies
ALTER TABLE public.space_comments ADD COLUMN parent_id uuid REFERENCES public.space_comments(id) ON DELETE CASCADE;

-- Create space_comment_likes table
CREATE TABLE public.space_comment_likes (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  comment_id uuid NOT NULL REFERENCES public.space_comments(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  UNIQUE(comment_id, user_id)
);

-- Enable RLS
ALTER TABLE public.space_comment_likes ENABLE ROW LEVEL SECURITY;

-- RLS policies for space_comment_likes
CREATE POLICY "Anyone can view comment likes" ON public.space_comment_likes FOR SELECT USING (true);
CREATE POLICY "Authenticated users can like comments" ON public.space_comment_likes FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can unlike comments" ON public.space_comment_likes FOR DELETE USING (auth.uid() = user_id);
