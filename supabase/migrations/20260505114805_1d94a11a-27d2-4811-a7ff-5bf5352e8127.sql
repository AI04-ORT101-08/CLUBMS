
-- 1. Fix speaker_payments: remove overly permissive public policies
DROP POLICY IF EXISTS "Anyone can view speaker payments" ON public.speaker_payments;
DROP POLICY IF EXISTS "Anyone can insert speaker payments" ON public.speaker_payments;
DROP POLICY IF EXISTS "Anyone can update speaker payments" ON public.speaker_payments;

CREATE POLICY "Admins can view speaker payments"
  ON public.speaker_payments FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'superadmin'));

CREATE POLICY "Admins can insert speaker payments"
  ON public.speaker_payments FOR INSERT TO authenticated
  WITH CHECK (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'superadmin'));

CREATE POLICY "Admins can update speaker payments"
  ON public.speaker_payments FOR UPDATE TO authenticated
  USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'superadmin'));

-- 2. Fix get_user_department: use auth.email() instead of profiles table
CREATE OR REPLACE FUNCTION public.get_user_department(user_email text)
  RETURNS department_type
  LANGUAGE sql
  STABLE SECURITY DEFINER
  SET search_path = public
AS $$
  SELECT department
  FROM public.members
  WHERE email = (SELECT email FROM auth.users WHERE id = auth.uid())
  LIMIT 1
$$;

-- 3. Fix bug-screenshots: require authentication for uploads
DROP POLICY IF EXISTS "Anyone can upload bug screenshots" ON storage.objects;

CREATE POLICY "Authenticated users can upload bug screenshots"
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'bug-screenshots');
