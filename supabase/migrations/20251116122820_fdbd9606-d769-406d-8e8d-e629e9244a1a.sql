-- Create club_funds table
CREATE TABLE public.club_funds (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  amount NUMERIC(10, 0) NOT NULL,
  description TEXT,
  created_by UUID REFERENCES public.profiles(id),
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  is_active BOOLEAN NOT NULL DEFAULT true
);

-- Enable RLS
ALTER TABLE public.club_funds ENABLE ROW LEVEL SECURITY;

-- Admins and superadmins can insert funds
CREATE POLICY "Admins and superadmins can create funds"
ON public.club_funds
FOR INSERT
WITH CHECK (
  has_role(auth.uid(), 'admin'::app_role) OR 
  has_role(auth.uid(), 'superadmin'::app_role)
);

-- Admins and superadmins can update funds
CREATE POLICY "Admins and superadmins can update funds"
ON public.club_funds
FOR UPDATE
USING (
  has_role(auth.uid(), 'admin'::app_role) OR 
  has_role(auth.uid(), 'superadmin'::app_role)
);

-- Admins and superadmins can delete funds
CREATE POLICY "Admins and superadmins can delete funds"
ON public.club_funds
FOR DELETE
USING (
  has_role(auth.uid(), 'admin'::app_role) OR 
  has_role(auth.uid(), 'superadmin'::app_role)
);

-- Members (users and admins, not superadmins) can view active funds
CREATE POLICY "Members can view active funds"
ON public.club_funds
FOR SELECT
USING (
  is_active = true AND
  (has_role(auth.uid(), 'user'::app_role) OR has_role(auth.uid(), 'admin'::app_role))
);

-- Admins and superadmins can view all funds
CREATE POLICY "Admins can view all funds"
ON public.club_funds
FOR SELECT
USING (
  has_role(auth.uid(), 'admin'::app_role) OR 
  has_role(auth.uid(), 'superadmin'::app_role)
);

-- Add trigger for updated_at
CREATE TRIGGER update_club_funds_updated_at
BEFORE UPDATE ON public.club_funds
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();