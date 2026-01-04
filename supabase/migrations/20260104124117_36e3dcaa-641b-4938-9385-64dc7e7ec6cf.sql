-- Allow assigned users to view sheets that have Shopping Mode enabled
CREATE POLICY "Assigned users can view shopping sheets"
ON public.google_sheets
FOR SELECT
USING (
  auth.uid() IS NOT NULL
  AND shopping_mode_config IS NOT NULL
  AND (shopping_mode_config->>'enabled' = 'true')
  AND (
    -- Direct member assignment
    EXISTS (
      SELECT 1
      FROM jsonb_array_elements_text(COALESCE(shopping_mode_config->'assigned_members', '[]'::jsonb)) AS m(member_id)
      WHERE m.member_id = (
        SELECT mem.id::text
        FROM public.members mem
        WHERE mem.email = (
          SELECT p.email
          FROM public.profiles p
          WHERE p.id = auth.uid()
        )
        LIMIT 1
      )
    )
    OR
    -- Department assignment
    EXISTS (
      SELECT 1
      FROM jsonb_array_elements_text(COALESCE(shopping_mode_config->'assigned_departments', '[]'::jsonb)) AS d(dept)
      WHERE d.dept = (
        SELECT public.get_user_department(
          (
            SELECT p.email
            FROM public.profiles p
            WHERE p.id = auth.uid()
          )
        )::text
      )
    )
  )
);