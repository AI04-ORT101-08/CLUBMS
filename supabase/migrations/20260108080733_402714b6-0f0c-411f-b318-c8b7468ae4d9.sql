-- Create registration_requests table
CREATE TABLE public.registration_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name text NOT NULL,
  mssv text NOT NULL,
  email text NOT NULL,
  phone text,
  department department_type NOT NULL,
  password_hash text NOT NULL,
  status text NOT NULL DEFAULT 'pending',
  handled_by uuid,
  handled_at timestamp with time zone,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  UNIQUE(email),
  UNIQUE(mssv)
);

-- Enable RLS
ALTER TABLE public.registration_requests ENABLE ROW LEVEL SECURITY;

-- Anyone can create registration requests (no auth required)
CREATE POLICY "Anyone can create registration requests"
ON public.registration_requests
FOR INSERT
WITH CHECK (true);

-- Admins can view all registration requests
CREATE POLICY "Admins can view all registration requests"
ON public.registration_requests
FOR SELECT
USING (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'superadmin'::app_role));

-- Admins can update registration requests
CREATE POLICY "Admins can update registration requests"
ON public.registration_requests
FOR UPDATE
USING (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'superadmin'::app_role));

-- Admins can delete registration requests
CREATE POLICY "Admins can delete registration requests"
ON public.registration_requests
FOR DELETE
USING (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'superadmin'::app_role));