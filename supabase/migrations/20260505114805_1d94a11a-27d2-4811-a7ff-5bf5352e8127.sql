
-- Ensure speakers and speaker_payments exist when applying migrations to a fresh database
CREATE TABLE IF NOT EXISTS public.speakers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  password_hash text NOT NULL,
  banner_url text,
  is_active boolean NOT NULL DEFAULT true,
  created_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.speaker_payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  speaker_id uuid NOT NULL REFERENCES public.speakers(id) ON DELETE CASCADE,
  amount numeric NOT NULL,
  transaction_code text NOT NULL,
  status text NOT NULL DEFAULT 'pending',
  expires_at timestamptz NOT NULL,
  confirmed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.speakers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.speaker_payments ENABLE ROW LEVEL SECURITY;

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
