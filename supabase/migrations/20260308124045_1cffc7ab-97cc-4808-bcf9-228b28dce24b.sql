
-- Create space_moderators table
CREATE TABLE public.space_moderators (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  assigned_by uuid REFERENCES public.profiles(id),
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  UNIQUE (user_id)
);

-- Enable RLS
ALTER TABLE public.space_moderators ENABLE ROW LEVEL SECURITY;

-- Anyone authenticated can view moderators (needed for badge display)
CREATE POLICY "Anyone authenticated can view moderators"
  ON public.space_moderators FOR SELECT
  TO authenticated
  USING (auth.uid() IS NOT NULL);

-- Only superadmins can manage moderators
CREATE POLICY "Superadmins can insert moderators"
  ON public.space_moderators FOR INSERT
  TO authenticated
  WITH CHECK (has_role(auth.uid(), 'superadmin'::app_role));

CREATE POLICY "Superadmins can delete moderators"
  ON public.space_moderators FOR DELETE
  TO authenticated
  USING (has_role(auth.uid(), 'superadmin'::app_role));

-- Admins can also manage moderators
CREATE POLICY "Admins can insert moderators"
  ON public.space_moderators FOR INSERT
  TO authenticated
  WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins can delete moderators"
  ON public.space_moderators FOR DELETE
  TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role));
