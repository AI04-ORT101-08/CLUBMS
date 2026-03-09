
-- Add is_deleted column to space_comments for soft delete
ALTER TABLE public.space_comments ADD COLUMN is_deleted boolean NOT NULL DEFAULT false;

-- Add is_edited column to space_comments
ALTER TABLE public.space_comments ADD COLUMN is_edited boolean NOT NULL DEFAULT false;

-- Allow users to update their own comments (for editing)
CREATE POLICY "Users can update their own comments"
ON public.space_comments FOR UPDATE
USING (auth.uid() = user_id)
WITH CHECK (auth.uid() = user_id);

-- Create comment reports table
CREATE TABLE public.space_comment_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  comment_id uuid NOT NULL REFERENCES public.space_comments(id) ON DELETE CASCADE,
  reporter_id uuid NOT NULL,
  reason text NOT NULL,
  details text,
  status text NOT NULL DEFAULT 'pending',
  handled_by uuid,
  handled_at timestamp with time zone,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);

ALTER TABLE public.space_comment_reports ENABLE ROW LEVEL SECURITY;

-- RLS for comment reports
CREATE POLICY "Users can create comment reports"
ON public.space_comment_reports FOR INSERT
WITH CHECK (auth.uid() = reporter_id);

CREATE POLICY "Users can view own comment reports"
ON public.space_comment_reports FOR SELECT
USING (auth.uid() = reporter_id);

CREATE POLICY "Moderators can view all comment reports"
ON public.space_comment_reports FOR SELECT
USING (
  EXISTS (SELECT 1 FROM space_moderators WHERE space_moderators.user_id = auth.uid())
  OR has_role(auth.uid(), 'admin'::app_role)
  OR has_role(auth.uid(), 'superadmin'::app_role)
);

CREATE POLICY "Moderators can update comment reports"
ON public.space_comment_reports FOR UPDATE
USING (
  EXISTS (SELECT 1 FROM space_moderators WHERE space_moderators.user_id = auth.uid())
  OR has_role(auth.uid(), 'admin'::app_role)
  OR has_role(auth.uid(), 'superadmin'::app_role)
);
