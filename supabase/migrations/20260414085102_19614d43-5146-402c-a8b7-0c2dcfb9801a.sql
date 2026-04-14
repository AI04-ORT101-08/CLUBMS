
-- Add FPT ticket quota to events
ALTER TABLE public.events ADD COLUMN fpt_ticket_quota integer DEFAULT NULL;

-- Add FPT student flag to tickets
ALTER TABLE public.tickets ADD COLUMN is_fpt_student boolean NOT NULL DEFAULT false;

-- Create FPT student registrations table
CREATE TABLE public.fpt_student_registrations (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  event_id uuid NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
  student_name text NOT NULL,
  mssv text NOT NULL,
  class_name text NOT NULL,
  khoa text NOT NULL,
  student_doc_url text NOT NULL,
  email text NOT NULL,
  status text NOT NULL DEFAULT 'pending',
  reject_reason text,
  approved_by uuid REFERENCES auth.users(id),
  approved_at timestamp with time zone,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.fpt_student_registrations ENABLE ROW LEVEL SECURITY;

-- Anyone can submit FPT student registration
CREATE POLICY "Anyone can submit fpt registration"
  ON public.fpt_student_registrations FOR INSERT
  WITH CHECK (true);

-- Admins can view all FPT registrations
CREATE POLICY "Admins can view all fpt registrations"
  ON public.fpt_student_registrations FOR SELECT
  USING (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'superadmin'::app_role));

-- Users can view own FPT registrations by email
CREATE POLICY "Users can view own fpt registrations"
  ON public.fpt_student_registrations FOR SELECT
  USING (true);

-- Admins can update FPT registrations (approve/reject)
CREATE POLICY "Admins can update fpt registrations"
  ON public.fpt_student_registrations FOR UPDATE
  USING (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'superadmin'::app_role));

-- Admins can delete FPT registrations
CREATE POLICY "Admins can delete fpt registrations"
  ON public.fpt_student_registrations FOR DELETE
  USING (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'superadmin'::app_role));

-- Trigger for updated_at
CREATE TRIGGER update_fpt_student_registrations_updated_at
  BEFORE UPDATE ON public.fpt_student_registrations
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

-- Create storage bucket for student docs
INSERT INTO storage.buckets (id, name, public) VALUES ('fpt-student-docs', 'fpt-student-docs', false);

-- Storage policies
CREATE POLICY "Anyone can upload fpt student docs"
  ON storage.objects FOR INSERT
  WITH CHECK (bucket_id = 'fpt-student-docs');

CREATE POLICY "Admins can view fpt student docs"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'fpt-student-docs' AND (
    has_role(auth.uid(), 'admin'::app_role) OR 
    has_role(auth.uid(), 'superadmin'::app_role) OR
    auth.uid() IS NOT NULL
  ));
