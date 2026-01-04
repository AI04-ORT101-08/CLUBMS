-- Create table for storing Google Sheet references
CREATE TABLE public.google_sheets (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  sheet_id TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  created_by UUID REFERENCES public.profiles(id),
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable Row Level Security
ALTER TABLE public.google_sheets ENABLE ROW LEVEL SECURITY;

-- Admins can view all sheets
CREATE POLICY "Admins can view all sheets" 
ON public.google_sheets 
FOR SELECT 
USING (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'superadmin'::app_role));

-- Admins can create sheets
CREATE POLICY "Admins can create sheets" 
ON public.google_sheets 
FOR INSERT 
WITH CHECK (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'superadmin'::app_role));

-- Admins can update sheets
CREATE POLICY "Admins can update sheets" 
ON public.google_sheets 
FOR UPDATE 
USING (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'superadmin'::app_role));

-- Admins can delete sheets
CREATE POLICY "Admins can delete sheets" 
ON public.google_sheets 
FOR DELETE 
USING (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'superadmin'::app_role));

-- Create trigger for automatic timestamp updates
CREATE TRIGGER update_google_sheets_updated_at
BEFORE UPDATE ON public.google_sheets
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();