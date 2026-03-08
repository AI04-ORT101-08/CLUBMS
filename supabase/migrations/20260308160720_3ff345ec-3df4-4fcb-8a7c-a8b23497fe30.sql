DROP POLICY IF EXISTS "Moderators can update reports" ON public.space_reports;
CREATE POLICY "Moderators can update reports" ON public.space_reports FOR UPDATE USING (
  (EXISTS (SELECT 1 FROM space_moderators WHERE space_moderators.user_id = auth.uid()))
  OR has_role(auth.uid(), 'admin'::app_role)
  OR has_role(auth.uid(), 'superadmin'::app_role)
);

DROP POLICY IF EXISTS "Moderators can view all reports" ON public.space_reports;
CREATE POLICY "Moderators can view all reports" ON public.space_reports FOR SELECT USING (
  (EXISTS (SELECT 1 FROM space_moderators WHERE space_moderators.user_id = auth.uid()))
  OR has_role(auth.uid(), 'admin'::app_role)
  OR has_role(auth.uid(), 'superadmin'::app_role)
);

DROP POLICY IF EXISTS "Moderators can delete reports" ON public.space_reports;
CREATE POLICY "Moderators can delete reports" ON public.space_reports FOR DELETE USING (
  (EXISTS (SELECT 1 FROM space_moderators WHERE space_moderators.user_id = auth.uid()))
  OR has_role(auth.uid(), 'admin'::app_role)
  OR has_role(auth.uid(), 'superadmin'::app_role)
);