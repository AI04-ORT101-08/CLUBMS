
-- Post bans table (separate from full space bans)
CREATE TABLE public.space_post_bans (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  banned_by uuid,
  reason text NOT NULL,
  banned_until timestamp with time zone,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

ALTER TABLE public.space_post_bans ENABLE ROW LEVEL SECURITY;

-- Moderators can manage post bans
CREATE POLICY "Moderators can view post bans" ON public.space_post_bans FOR SELECT USING (
  (EXISTS (SELECT 1 FROM space_moderators WHERE space_moderators.user_id = auth.uid()))
  OR has_role(auth.uid(), 'admin'::app_role)
  OR has_role(auth.uid(), 'superadmin'::app_role)
);

CREATE POLICY "Moderators can create post bans" ON public.space_post_bans FOR INSERT WITH CHECK (
  (EXISTS (SELECT 1 FROM space_moderators WHERE space_moderators.user_id = auth.uid()))
  OR has_role(auth.uid(), 'admin'::app_role)
  OR has_role(auth.uid(), 'superadmin'::app_role)
);

CREATE POLICY "Moderators can update post bans" ON public.space_post_bans FOR UPDATE USING (
  (EXISTS (SELECT 1 FROM space_moderators WHERE space_moderators.user_id = auth.uid()))
  OR has_role(auth.uid(), 'admin'::app_role)
  OR has_role(auth.uid(), 'superadmin'::app_role)
);

CREATE POLICY "Moderators can delete post bans" ON public.space_post_bans FOR DELETE USING (
  (EXISTS (SELECT 1 FROM space_moderators WHERE space_moderators.user_id = auth.uid()))
  OR has_role(auth.uid(), 'admin'::app_role)
  OR has_role(auth.uid(), 'superadmin'::app_role)
);

-- Users can check their own post ban status
CREATE POLICY "Users can check own post ban" ON public.space_post_bans FOR SELECT USING (
  auth.uid() = user_id
);
