
CREATE TABLE public.tag_suggestions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  tag_name text NOT NULL,
  reason text NOT NULL,
  status text NOT NULL DEFAULT 'pending',
  handled_by uuid,
  handled_at timestamptz,
  reject_reason text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.tag_suggestions ENABLE ROW LEVEL SECURITY;

-- Users can create their own suggestions
CREATE POLICY "Users can create tag suggestions"
  ON public.tag_suggestions FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id);

-- Users can view their own suggestions
CREATE POLICY "Users can view own tag suggestions"
  ON public.tag_suggestions FOR SELECT TO authenticated
  USING (auth.uid() = user_id);

-- Moderators can view all suggestions
CREATE POLICY "Moderators can view all tag suggestions"
  ON public.tag_suggestions FOR SELECT TO authenticated
  USING (
    EXISTS (SELECT 1 FROM space_moderators WHERE space_moderators.user_id = auth.uid())
    OR has_role(auth.uid(), 'admin')
    OR has_role(auth.uid(), 'superadmin')
  );

-- Moderators can update suggestions
CREATE POLICY "Moderators can update tag suggestions"
  ON public.tag_suggestions FOR UPDATE TO authenticated
  USING (
    EXISTS (SELECT 1 FROM space_moderators WHERE space_moderators.user_id = auth.uid())
    OR has_role(auth.uid(), 'admin')
    OR has_role(auth.uid(), 'superadmin')
  );
