-- Create enum for recipient types
CREATE TYPE public.recipient_type AS ENUM ('all', 'department', 'individual');

-- Create notifications table
CREATE TABLE public.notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  content TEXT NOT NULL,
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL,
  recipient_type public.recipient_type NOT NULL,
  recipient_department public.department_type,
  recipient_user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE
);

-- Enable RLS
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

-- Admins and superadmins can create notifications
CREATE POLICY "Admins can create notifications"
ON public.notifications
FOR INSERT
TO authenticated
WITH CHECK (
  has_role(auth.uid(), 'admin'::app_role) OR 
  has_role(auth.uid(), 'superadmin'::app_role)
);

-- Admins and superadmins can view all notifications
CREATE POLICY "Admins can view all notifications"
ON public.notifications
FOR SELECT
TO authenticated
USING (
  has_role(auth.uid(), 'admin'::app_role) OR 
  has_role(auth.uid(), 'superadmin'::app_role)
);

-- Users can view notifications sent to them
CREATE POLICY "Users can view their notifications"
ON public.notifications
FOR SELECT
TO authenticated
USING (
  recipient_type = 'all'::recipient_type OR
  (
    recipient_type = 'department'::recipient_type AND 
    recipient_department = (
      SELECT get_user_department((SELECT email FROM public.profiles WHERE id = auth.uid()))
    )
  ) OR
  (
    recipient_type = 'individual'::recipient_type AND 
    recipient_user_id = auth.uid()
  )
);

-- Admins and superadmins can delete notifications
CREATE POLICY "Admins can delete notifications"
ON public.notifications
FOR DELETE
TO authenticated
USING (
  has_role(auth.uid(), 'admin'::app_role) OR 
  has_role(auth.uid(), 'superadmin'::app_role)
);

-- Create index for better query performance
CREATE INDEX idx_notifications_recipient_type ON public.notifications(recipient_type);
CREATE INDEX idx_notifications_recipient_department ON public.notifications(recipient_department);
CREATE INDEX idx_notifications_recipient_user_id ON public.notifications(recipient_user_id);
CREATE INDEX idx_notifications_created_at ON public.notifications(created_at DESC);