-- Allow users to view members in their department
-- First create a helper function to get user's department
CREATE OR REPLACE FUNCTION public.get_user_department(user_email text)
RETURNS department_type
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT department
  FROM public.members
  WHERE email = user_email
  LIMIT 1
$$;

-- Create policy for users to view members in same department
CREATE POLICY "Users can view members in their department"
ON public.members
FOR SELECT
USING (
  auth.uid() IS NOT NULL 
  AND has_role(auth.uid(), 'user'::app_role)
  AND department = (
    SELECT get_user_department(
      (SELECT email FROM public.profiles WHERE id = auth.uid())
    )
  )
);