-- Create tasks table
CREATE TABLE public.tasks (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  title TEXT NOT NULL,
  description TEXT,
  created_by UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  department department_type NOT NULL,
  assigned_to UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'in_progress', 'completed')),
  due_date TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.tasks ENABLE ROW LEVEL SECURITY;

-- Department leaders can create tasks for their department
CREATE POLICY "Department leaders can create tasks"
ON public.tasks
FOR INSERT
WITH CHECK (
  has_role(auth.uid(), 'department_leader') 
  AND department = (
    SELECT get_user_department((SELECT email FROM profiles WHERE id = auth.uid()))
  )
);

-- Department leaders can view tasks they created
CREATE POLICY "Department leaders can view their tasks"
ON public.tasks
FOR SELECT
USING (
  has_role(auth.uid(), 'department_leader') 
  AND created_by = auth.uid()
);

-- Department leaders can update tasks they created
CREATE POLICY "Department leaders can update their tasks"
ON public.tasks
FOR UPDATE
USING (
  has_role(auth.uid(), 'department_leader') 
  AND created_by = auth.uid()
);

-- Department leaders can delete tasks they created
CREATE POLICY "Department leaders can delete their tasks"
ON public.tasks
FOR DELETE
USING (
  has_role(auth.uid(), 'department_leader') 
  AND created_by = auth.uid()
);

-- Members can view tasks assigned to them individually
CREATE POLICY "Members can view their individual tasks"
ON public.tasks
FOR SELECT
USING (
  has_role(auth.uid(), 'user')
  AND assigned_to = auth.uid()
);

-- Members can view department-wide tasks
CREATE POLICY "Members can view department tasks"
ON public.tasks
FOR SELECT
USING (
  has_role(auth.uid(), 'user')
  AND assigned_to IS NULL
  AND department = (
    SELECT get_user_department((SELECT email FROM profiles WHERE id = auth.uid()))
  )
);

-- Members can update status of their tasks
CREATE POLICY "Members can update their task status"
ON public.tasks
FOR UPDATE
USING (
  has_role(auth.uid(), 'user')
  AND (assigned_to = auth.uid() OR (assigned_to IS NULL AND department = (
    SELECT get_user_department((SELECT email FROM profiles WHERE id = auth.uid()))
  )))
)
WITH CHECK (
  has_role(auth.uid(), 'user')
  AND (assigned_to = auth.uid() OR (assigned_to IS NULL AND department = (
    SELECT get_user_department((SELECT email FROM profiles WHERE id = auth.uid()))
  )))
);

-- Admins can view all tasks
CREATE POLICY "Admins can view all tasks"
ON public.tasks
FOR SELECT
USING (
  has_role(auth.uid(), 'admin') OR has_role(auth.uid(), 'superadmin')
);

-- Create trigger for updated_at
CREATE TRIGGER update_tasks_updated_at
BEFORE UPDATE ON public.tasks
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();