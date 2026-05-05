CREATE POLICY "Superadmins can update polaroid items"
ON public.polaroid_items
FOR UPDATE
USING (has_role(auth.uid(), 'superadmin'::app_role))
WITH CHECK (has_role(auth.uid(), 'superadmin'::app_role));