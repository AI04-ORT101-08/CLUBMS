-- Drop old restrictive policies for department leaders
DROP POLICY IF EXISTS "Department leaders can update their tasks" ON public.tasks;
DROP POLICY IF EXISTS "Department leaders can delete their tasks" ON public.tasks;

-- Create new policies for admins/superadmins to update and delete any task
CREATE POLICY "Admins can update all tasks"
ON public.tasks
FOR UPDATE
USING (
  has_role(auth.uid(), 'admin'::app_role) OR 
  has_role(auth.uid(), 'superadmin'::app_role)
);

CREATE POLICY "Admins can delete all tasks"
ON public.tasks
FOR DELETE
USING (
  has_role(auth.uid(), 'admin'::app_role) OR 
  has_role(auth.uid(), 'superadmin'::app_role)
);

-- Create new policies for department leaders to update/delete tasks in their department
CREATE POLICY "Department leaders can update department tasks"
ON public.tasks
FOR UPDATE
USING (
  has_role(auth.uid(), 'department_leader'::app_role) AND
  department = (
    SELECT get_user_department((
      SELECT email FROM profiles WHERE id = auth.uid()
    ))
  )
);

CREATE POLICY "Department leaders can delete department tasks"
ON public.tasks
FOR DELETE
USING (
  has_role(auth.uid(), 'department_leader'::app_role) AND
  department = (
    SELECT get_user_department((
      SELECT email FROM profiles WHERE id = auth.uid()
    ))
  )
);