-- Drop the old restrictive policy for department leaders viewing tasks
DROP POLICY IF EXISTS "Department leaders can view their tasks" ON public.tasks;

-- Create new policy for department leaders to view ALL tasks in their department
CREATE POLICY "Department leaders can view all department tasks"
ON public.tasks
FOR SELECT
USING (
  has_role(auth.uid(), 'department_leader'::app_role) AND
  department = (
    SELECT get_user_department((
      SELECT email FROM profiles WHERE id = auth.uid()
    ))
  )
);