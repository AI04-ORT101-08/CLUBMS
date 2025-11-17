-- Fix storage policies to allow superadmins to upload
DROP POLICY IF EXISTS "Only admins can upload pandoru images" ON storage.objects;
DROP POLICY IF EXISTS "Only admins can delete pandoru images" ON storage.objects;

CREATE POLICY "Admins and superadmins can upload pandoru images"
ON storage.objects
FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'pandoru-images' 
  AND (
    public.has_role(auth.uid(), 'admin'::app_role)
    OR public.has_role(auth.uid(), 'superadmin'::app_role)
  )
);

CREATE POLICY "Admins and superadmins can delete pandoru images"
ON storage.objects
FOR DELETE
TO authenticated
USING (
  bucket_id = 'pandoru-images' 
  AND (
    public.has_role(auth.uid(), 'admin'::app_role)
    OR public.has_role(auth.uid(), 'superadmin'::app_role)
  )
);

-- Increase file size limit to 300MB (314572800 bytes)
UPDATE storage.buckets 
SET file_size_limit = 314572800
WHERE id = 'pandoru-images';