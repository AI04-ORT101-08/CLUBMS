
-- Posts table
CREATE TABLE public.space_posts (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  content TEXT,
  image_url TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Comments table
CREATE TABLE public.space_comments (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  post_id UUID NOT NULL REFERENCES public.space_posts(id) ON DELETE CASCADE,
  user_id UUID NOT NULL,
  content TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Likes table
CREATE TABLE public.space_likes (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  post_id UUID NOT NULL REFERENCES public.space_posts(id) ON DELETE CASCADE,
  user_id UUID NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(post_id, user_id)
);

-- Enable RLS
ALTER TABLE public.space_posts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.space_comments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.space_likes ENABLE ROW LEVEL SECURITY;

-- Enable realtime for posts, comments, likes
ALTER PUBLICATION supabase_realtime ADD TABLE public.space_posts;
ALTER PUBLICATION supabase_realtime ADD TABLE public.space_comments;
ALTER PUBLICATION supabase_realtime ADD TABLE public.space_likes;

-- Posts RLS: anyone can view, authenticated can create, owner can update/delete
CREATE POLICY "Anyone can view posts" ON public.space_posts FOR SELECT USING (true);
CREATE POLICY "Authenticated users can create posts" ON public.space_posts FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update their own posts" ON public.space_posts FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "Users can delete their own posts" ON public.space_posts FOR DELETE USING (auth.uid() = user_id);
CREATE POLICY "Admins can delete any post" ON public.space_posts FOR DELETE USING (has_role(auth.uid(), 'admin') OR has_role(auth.uid(), 'superadmin'));

-- Comments RLS
CREATE POLICY "Anyone can view comments" ON public.space_comments FOR SELECT USING (true);
CREATE POLICY "Authenticated users can create comments" ON public.space_comments FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can delete their own comments" ON public.space_comments FOR DELETE USING (auth.uid() = user_id);
CREATE POLICY "Admins can delete any comment" ON public.space_comments FOR DELETE USING (has_role(auth.uid(), 'admin') OR has_role(auth.uid(), 'superadmin'));

-- Likes RLS
CREATE POLICY "Anyone can view likes" ON public.space_likes FOR SELECT USING (true);
CREATE POLICY "Authenticated users can like" ON public.space_likes FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can unlike" ON public.space_likes FOR DELETE USING (auth.uid() = user_id);

-- Storage bucket for post images
INSERT INTO storage.buckets (id, name, public) VALUES ('space-images', 'space-images', true);

CREATE POLICY "Authenticated users can upload space images" ON storage.objects FOR INSERT WITH CHECK (bucket_id = 'space-images' AND auth.uid() IS NOT NULL);
CREATE POLICY "Anyone can view space images" ON storage.objects FOR SELECT USING (bucket_id = 'space-images');
CREATE POLICY "Users can delete their own space images" ON storage.objects FOR DELETE USING (bucket_id = 'space-images' AND auth.uid()::text = (storage.foldername(name))[1]);

-- Updated_at trigger for posts
CREATE TRIGGER update_space_posts_updated_at
BEFORE UPDATE ON public.space_posts
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

-- Also update profiles RLS to allow anyone authenticated to view profiles (for displaying post author info)
CREATE POLICY "Authenticated users can view all profiles for space" ON public.profiles FOR SELECT USING (auth.uid() IS NOT NULL);
