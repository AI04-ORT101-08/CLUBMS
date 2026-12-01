DROP POLICY IF EXISTS "Staff can create space notifications" ON public.space_notifications;
CREATE POLICY "Users can create notifications as themselves" ON public.space_notifications
FOR INSERT TO authenticated
WITH CHECK (actor_id = (select auth.uid()));

CREATE OR REPLACE FUNCTION public.department_leader_ids(_user_ids uuid[])
RETURNS SETOF uuid
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT ur.user_id FROM public.user_roles ur
  WHERE ur.role = 'department_leader' AND ur.user_id = ANY(_user_ids)
$$;
REVOKE EXECUTE ON FUNCTION public.department_leader_ids(uuid[]) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.department_leader_ids(uuid[]) TO authenticated, service_role;