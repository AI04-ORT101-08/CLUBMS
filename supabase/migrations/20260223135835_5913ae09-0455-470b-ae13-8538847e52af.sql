CREATE POLICY "Admins and superadmins can update pandoru images"
ON storage.objects
FOR UPDATE
TO authenticated
USING (
  bucket_id = 'pandoru-images'
  AND (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'superadmin'::app_role))
)
WITH CHECK (
  bucket_id = 'pandoru-images'
  AND (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'superadmin'::app_role))
);