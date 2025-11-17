-- Create storage bucket for background music
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'background-music',
  'background-music',
  true,
  10485760, -- 10MB limit
  ARRAY['audio/mpeg', 'audio/mp3']
);

-- RLS policies for background-music bucket
CREATE POLICY "Anyone can view background music"
ON storage.objects FOR SELECT
USING (bucket_id = 'background-music');

CREATE POLICY "Admins can upload background music"
ON storage.objects FOR INSERT
WITH CHECK (
  bucket_id = 'background-music' 
  AND (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'superadmin'::app_role))
);

CREATE POLICY "Admins can delete background music"
ON storage.objects FOR DELETE
USING (
  bucket_id = 'background-music'
  AND (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'superadmin'::app_role))
);

-- Insert default background music settings
INSERT INTO system_settings (key, value)
VALUES (
  'background_music',
  '{"enabled": false, "volume": 0.5, "currentFile": null}'::jsonb
)
ON CONFLICT (key) DO NOTHING;