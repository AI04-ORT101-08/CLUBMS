-- Allow authenticated users to check if any user has a role (for MiraiJC badge)
CREATE POLICY "Authenticated users can check roles for badge"
ON public.user_roles
FOR SELECT
USING (auth.uid() IS NOT NULL);