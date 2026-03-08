CREATE POLICY "Moderators can update any post" ON public.space_posts
FOR UPDATE TO authenticated
USING (
  (EXISTS (SELECT 1 FROM space_moderators WHERE space_moderators.user_id = auth.uid()))
  OR has_role(auth.uid(), 'admin'::app_role)
  OR has_role(auth.uid(), 'superadmin'::app_role)
);