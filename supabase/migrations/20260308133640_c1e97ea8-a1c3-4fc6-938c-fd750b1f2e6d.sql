
-- Create space_reports table
CREATE TABLE public.space_reports (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  post_id UUID REFERENCES public.space_posts(id) ON DELETE CASCADE NOT NULL,
  reporter_id UUID NOT NULL,
  reason TEXT NOT NULL,
  details TEXT,
  status TEXT NOT NULL DEFAULT 'pending',
  handled_by UUID,
  handled_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.space_reports ENABLE ROW LEVEL SECURITY;

-- Users can create reports
CREATE POLICY "Users can create reports" ON public.space_reports
  FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = reporter_id);

-- Users can view their own reports
CREATE POLICY "Users can view own reports" ON public.space_reports
  FOR SELECT TO authenticated
  USING (auth.uid() = reporter_id);

-- Moderators can view all reports (via space_moderators)
CREATE POLICY "Moderators can view all reports" ON public.space_reports
  FOR SELECT TO authenticated
  USING (
    EXISTS (SELECT 1 FROM public.space_moderators WHERE user_id = auth.uid())
    OR has_role(auth.uid(), 'superadmin')
  );

-- Moderators can update reports
CREATE POLICY "Moderators can update reports" ON public.space_reports
  FOR UPDATE TO authenticated
  USING (
    EXISTS (SELECT 1 FROM public.space_moderators WHERE user_id = auth.uid())
    OR has_role(auth.uid(), 'superadmin')
  );

-- Moderators can delete reports
CREATE POLICY "Moderators can delete reports" ON public.space_reports
  FOR DELETE TO authenticated
  USING (
    EXISTS (SELECT 1 FROM public.space_moderators WHERE user_id = auth.uid())
    OR has_role(auth.uid(), 'superadmin')
  );

-- Enable realtime
ALTER PUBLICATION supabase_realtime ADD TABLE public.space_reports;
