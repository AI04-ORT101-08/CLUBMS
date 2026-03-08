
CREATE TABLE public.space_post_tags (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  post_id UUID NOT NULL REFERENCES public.space_posts(id) ON DELETE CASCADE,
  tagged_user_id UUID NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(post_id, tagged_user_id)
);

ALTER TABLE public.space_post_tags ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can view post tags" ON public.space_post_tags FOR SELECT USING (true);

CREATE POLICY "Post authors can insert tags" ON public.space_post_tags FOR INSERT WITH CHECK (
  EXISTS (SELECT 1 FROM public.space_posts WHERE id = post_id AND user_id = auth.uid())
);

CREATE POLICY "Post authors can delete tags" ON public.space_post_tags FOR DELETE USING (
  EXISTS (SELECT 1 FROM public.space_posts WHERE id = post_id AND user_id = auth.uid())
);
