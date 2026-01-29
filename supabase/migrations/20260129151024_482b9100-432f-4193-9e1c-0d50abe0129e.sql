-- Allow admins and superadmins to create tasks for any department
CREATE POLICY "Admins can create tasks" 
ON public.tasks 
FOR INSERT 
WITH CHECK (
  has_role(auth.uid(), 'admin'::app_role) OR 
  has_role(auth.uid(), 'superadmin'::app_role)
);