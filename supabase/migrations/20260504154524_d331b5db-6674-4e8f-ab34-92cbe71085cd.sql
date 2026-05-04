
CREATE TABLE public.polaroid_item_comments (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  item_id uuid NOT NULL REFERENCES public.polaroid_items(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  content text NOT NULL,
  parent_id uuid REFERENCES public.polaroid_item_comments(id) ON DELETE CASCADE,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);

ALTER TABLE public.polaroid_item_comments ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone authenticated can view polaroid comments"
ON public.polaroid_item_comments
FOR SELECT
TO authenticated
USING (true);

CREATE POLICY "Users can create polaroid comments"
ON public.polaroid_item_comments
FOR INSERT
TO authenticated
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete own polaroid comments"
ON public.polaroid_item_comments
FOR DELETE
TO authenticated
USING (auth.uid() = user_id OR has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'superadmin'::app_role));

CREATE POLICY "Users can update own polaroid comments"
ON public.polaroid_item_comments
FOR UPDATE
TO authenticated
USING (auth.uid() = user_id)
WITH CHECK (auth.uid() = user_id);
