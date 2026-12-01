DROP POLICY IF EXISTS "Authenticated users can check roles for badge" ON public.user_roles;

DROP POLICY IF EXISTS "Anyone authenticated can view moderators" ON public.space_moderators;
CREATE POLICY "Moderators and admins can view moderators" ON public.space_moderators
FOR SELECT TO authenticated
USING (user_id = (select auth.uid()) OR (select public.has_role((select auth.uid()), 'admin')) OR (select public.has_role((select auth.uid()), 'superadmin')));

DROP POLICY IF EXISTS "Anyone can view usage logs" ON public.saucenao_usage_log;
CREATE POLICY "Users and admins can view usage logs" ON public.saucenao_usage_log
FOR SELECT TO authenticated
USING (user_id = (select auth.uid()) OR (select public.has_role((select auth.uid()), 'admin')) OR (select public.has_role((select auth.uid()), 'superadmin')));

DROP POLICY IF EXISTS "Authenticated users can view bot data" ON public.discord_bot_data;
CREATE POLICY "Admins can view bot data" ON public.discord_bot_data
FOR SELECT TO authenticated
USING ((select public.has_role((select auth.uid()), 'admin')) OR (select public.has_role((select auth.uid()), 'superadmin')));

DROP POLICY IF EXISTS "Authenticated users can create space notifications" ON public.space_notifications;
CREATE POLICY "Staff can create space notifications" ON public.space_notifications
FOR INSERT TO authenticated
WITH CHECK (
  user_id = (select auth.uid())
  OR (select public.has_role((select auth.uid()), 'admin'))
  OR (select public.has_role((select auth.uid()), 'superadmin'))
  OR EXISTS (SELECT 1 FROM public.space_moderators m WHERE m.user_id = (select auth.uid()))
);

DROP POLICY IF EXISTS "Admins can view fpt student docs" ON storage.objects;
CREATE POLICY "Admins can view fpt student docs" ON storage.objects
FOR SELECT TO authenticated
USING (bucket_id = 'fpt-student-docs' AND ((select public.has_role((select auth.uid()), 'admin')) OR (select public.has_role((select auth.uid()), 'superadmin'))));

DROP POLICY IF EXISTS "Authenticated users can update checkin photos" ON storage.objects;
CREATE POLICY "Club staff can update checkin photos" ON storage.objects
FOR UPDATE TO authenticated
USING (bucket_id = 'checkin-photos' AND ((select public.has_role((select auth.uid()), 'admin')) OR (select public.has_role((select auth.uid()), 'superadmin')) OR (select public.has_role((select auth.uid()), 'user'))))
WITH CHECK (bucket_id = 'checkin-photos' AND ((select public.has_role((select auth.uid()), 'admin')) OR (select public.has_role((select auth.uid()), 'superadmin')) OR (select public.has_role((select auth.uid()), 'user'))));