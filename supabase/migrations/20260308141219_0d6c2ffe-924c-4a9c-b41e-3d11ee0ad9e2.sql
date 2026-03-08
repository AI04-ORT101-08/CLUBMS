
CREATE TABLE public.space_banned_users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  banned_by uuid,
  reason text,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT space_banned_users_user_id_key UNIQUE (user_id)
);

ALTER TABLE public.space_banned_users ENABLE ROW LEVEL SECURITY;

-- Moderators and admins can view banned users
CREATE POLICY "Moderators can view banned users"
  ON public.space_banned_users FOR SELECT
  TO authenticated
  USING (
    EXISTS (SELECT 1 FROM public.space_moderators WHERE space_moderators.user_id = auth.uid())
    OR has_role(auth.uid(), 'admin'::app_role)
    OR has_role(auth.uid(), 'superadmin'::app_role)
  );

-- Moderators and admins can ban users
CREATE POLICY "Moderators can ban users"
  ON public.space_banned_users FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (SELECT 1 FROM public.space_moderators WHERE space_moderators.user_id = auth.uid())
    OR has_role(auth.uid(), 'admin'::app_role)
    OR has_role(auth.uid(), 'superadmin'::app_role)
  );

-- Moderators and admins can unban users
CREATE POLICY "Moderators can unban users"
  ON public.space_banned_users FOR DELETE
  TO authenticated
  USING (
    EXISTS (SELECT 1 FROM public.space_moderators WHERE space_moderators.user_id = auth.uid())
    OR has_role(auth.uid(), 'admin'::app_role)
    OR has_role(auth.uid(), 'superadmin'::app_role)
  );

-- Users can check if they are banned
CREATE POLICY "Users can check own ban status"
  ON public.space_banned_users FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);
