-- Allow department leaders to view active club funds
DROP POLICY IF EXISTS "Members can view active funds" ON public.club_funds;

CREATE POLICY "Members can view active funds" 
ON public.club_funds 
FOR SELECT 
USING (
  is_active = true 
  AND (
    has_role(auth.uid(), 'user') 
    OR has_role(auth.uid(), 'admin')
    OR has_role(auth.uid(), 'department_leader')
  )
);

-- Allow department leaders to view members in their department
DROP POLICY IF EXISTS "Department leaders can view their department members" ON public.members;

CREATE POLICY "Department leaders can view their department members"
ON public.members
FOR SELECT
USING (
  auth.uid() IS NOT NULL 
  AND has_role(auth.uid(), 'department_leader')
  AND department = (
    SELECT get_user_department((SELECT email FROM profiles WHERE id = auth.uid()))
  )
);