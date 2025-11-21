-- Add new columns to events table for ticket management
ALTER TABLE public.events
ADD COLUMN ticket_sale_start timestamp with time zone,
ADD COLUMN ticket_sale_end timestamp with time zone,
ADD COLUMN is_unlimited_tickets boolean NOT NULL DEFAULT false,
ADD COLUMN ticket_type text NOT NULL DEFAULT 'default',
ADD COLUMN ticket_template_url text;

-- Add check constraint for ticket_type
ALTER TABLE public.events
ADD CONSTRAINT events_ticket_type_check 
CHECK (ticket_type IN ('default', 'custom'));

-- Create storage bucket for ticket templates if not exists
INSERT INTO storage.buckets (id, name, public)
VALUES ('ticket-templates', 'ticket-templates', false)
ON CONFLICT (id) DO NOTHING;

-- RLS policies for ticket templates bucket
CREATE POLICY "Admins can upload ticket templates"
ON storage.objects
FOR INSERT
WITH CHECK (
  bucket_id = 'ticket-templates' 
  AND (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'superadmin'::app_role))
);

CREATE POLICY "Admins can view ticket templates"
ON storage.objects
FOR SELECT
USING (
  bucket_id = 'ticket-templates'
  AND (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'superadmin'::app_role))
);

CREATE POLICY "Admins can update ticket templates"
ON storage.objects
FOR UPDATE
USING (
  bucket_id = 'ticket-templates'
  AND (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'superadmin'::app_role))
);

CREATE POLICY "Admins can delete ticket templates"
ON storage.objects
FOR DELETE
USING (
  bucket_id = 'ticket-templates'
  AND (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'superadmin'::app_role))
);