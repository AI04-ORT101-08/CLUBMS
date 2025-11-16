-- Fix RLS policy: Regular users should only see members in their department
-- Drop the old policy that allows all users to see all members
DROP POLICY IF EXISTS "Authenticated users with roles can view members" ON public.members;

-- Create new policy that only allows admins and superadmins to view all members
CREATE POLICY "Admins can view all members"
  ON public.members FOR SELECT
  USING (
    auth.uid() IS NOT NULL AND (
      public.has_role(auth.uid(), 'superadmin'::app_role) OR
      public.has_role(auth.uid(), 'admin'::app_role)
    )
  );