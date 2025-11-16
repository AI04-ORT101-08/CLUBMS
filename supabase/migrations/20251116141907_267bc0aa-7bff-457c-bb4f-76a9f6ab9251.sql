-- Add read status and read_at columns to notifications table
ALTER TABLE public.notifications 
ADD COLUMN read BOOLEAN DEFAULT false NOT NULL,
ADD COLUMN read_at TIMESTAMP WITH TIME ZONE;

-- Create index for better query performance on read status
CREATE INDEX idx_notifications_read ON public.notifications(read);
CREATE INDEX idx_notifications_user_read ON public.notifications(recipient_user_id, read) WHERE recipient_user_id IS NOT NULL;

-- Allow users to mark their notifications as read
CREATE POLICY "Users can mark their notifications as read"
ON public.notifications
FOR UPDATE
TO authenticated
USING (
  recipient_type = 'all'::recipient_type OR
  (
    recipient_type = 'department'::recipient_type AND 
    recipient_department = (
      SELECT get_user_department((SELECT email FROM public.profiles WHERE id = auth.uid()))
    )
  ) OR
  (
    recipient_type = 'individual'::recipient_type AND 
    recipient_user_id = auth.uid()
  )
)
WITH CHECK (
  recipient_type = 'all'::recipient_type OR
  (
    recipient_type = 'department'::recipient_type AND 
    recipient_department = (
      SELECT get_user_department((SELECT email FROM public.profiles WHERE id = auth.uid()))
    )
  ) OR
  (
    recipient_type = 'individual'::recipient_type AND 
    recipient_user_id = auth.uid()
  )
);