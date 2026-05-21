
ALTER TABLE public.polaroid_item_likes
  ALTER COLUMN user_id DROP NOT NULL,
  ADD COLUMN IF NOT EXISTS fake_name text;

CREATE POLICY "Admins can insert fake polaroid likes"
ON public.polaroid_item_likes
FOR INSERT
TO authenticated
WITH CHECK (
  fake_name IS NOT NULL
  AND user_id IS NULL
  AND (public.has_role(auth.uid(), 'admin'::app_role) OR public.has_role(auth.uid(), 'superadmin'::app_role))
);

CREATE POLICY "Admins can delete fake polaroid likes"
ON public.polaroid_item_likes
FOR DELETE
TO authenticated
USING (
  fake_name IS NOT NULL
  AND (public.has_role(auth.uid(), 'admin'::app_role) OR public.has_role(auth.uid(), 'superadmin'::app_role))
);
