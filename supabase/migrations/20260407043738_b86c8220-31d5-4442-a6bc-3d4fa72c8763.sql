
-- Add checkin_photo_url column to tickets table
ALTER TABLE public.tickets ADD COLUMN checkin_photo_url text;

-- Create storage bucket for check-in photos
INSERT INTO storage.buckets (id, name, public) VALUES ('checkin-photos', 'checkin-photos', true);

-- Storage policies for checkin-photos bucket
CREATE POLICY "Anyone can view checkin photos"
ON storage.objects FOR SELECT
USING (bucket_id = 'checkin-photos');

CREATE POLICY "Authenticated users can upload checkin photos"
ON storage.objects FOR INSERT
WITH CHECK (bucket_id = 'checkin-photos' AND auth.uid() IS NOT NULL);

CREATE POLICY "Authenticated users can update checkin photos"
ON storage.objects FOR UPDATE
USING (bucket_id = 'checkin-photos' AND auth.uid() IS NOT NULL);
