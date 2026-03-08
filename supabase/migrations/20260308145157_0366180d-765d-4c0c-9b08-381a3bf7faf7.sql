
-- Create space_reposts table for quote repost functionality
CREATE TABLE public.space_reposts (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  original_post_id UUID NOT NULL REFERENCES public.space_posts(id) ON DELETE CASCADE,
  caption TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.space_reposts ENABLE ROW LEVEL SECURITY;

-- Anyone can view reposts
CREATE POLICY "Anyone can view reposts" ON public.space_reposts
  FOR SELECT USING (true);

-- Authenticated users can create reposts
CREATE POLICY "Authenticated users can create reposts" ON public.space_reposts
  FOR INSERT WITH CHECK (auth.uid() = user_id);

-- Users can delete their own reposts
CREATE POLICY "Users can delete their own reposts" ON public.space_reposts
  FOR DELETE USING (auth.uid() = user_id);

-- Admins can delete any repost
CREATE POLICY "Admins can delete any repost" ON public.space_reposts
  FOR DELETE USING (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'superadmin'::app_role));

-- Enable realtime
ALTER PUBLICATION supabase_realtime ADD TABLE public.space_reposts;
