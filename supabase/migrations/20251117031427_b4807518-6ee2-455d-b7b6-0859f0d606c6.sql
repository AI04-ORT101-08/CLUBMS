-- Create table for system settings
CREATE TABLE IF NOT EXISTS public.system_settings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  key TEXT UNIQUE NOT NULL,
  value JSONB NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_by UUID REFERENCES auth.users(id)
);

-- Enable RLS
ALTER TABLE public.system_settings ENABLE ROW LEVEL SECURITY;

-- Policy: Everyone can view settings
CREATE POLICY "Anyone can view system settings"
ON public.system_settings
FOR SELECT
TO authenticated
USING (true);

-- Policy: Only admins can update settings
CREATE POLICY "Only admins can update system settings"
ON public.system_settings
FOR ALL
TO authenticated
USING (public.has_role(auth.uid(), 'admin'))
WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- Insert default falling effect setting
INSERT INTO public.system_settings (key, value)
VALUES ('falling_effect', '{"type": "sakura", "enabled": true}'::jsonb)
ON CONFLICT (key) DO NOTHING;

-- Create storage bucket for pandoru images
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'pandoru-images',
  'pandoru-images',
  true,
  5242880, -- 5MB limit per file
  ARRAY['image/png']::text[]
)
ON CONFLICT (id) DO NOTHING;

-- Storage policies for pandoru images
CREATE POLICY "Anyone can view pandoru images"
ON storage.objects
FOR SELECT
TO authenticated
USING (bucket_id = 'pandoru-images');

CREATE POLICY "Only admins can upload pandoru images"
ON storage.objects
FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'pandoru-images' 
  AND public.has_role(auth.uid(), 'admin')
);

CREATE POLICY "Only admins can delete pandoru images"
ON storage.objects
FOR DELETE
TO authenticated
USING (
  bucket_id = 'pandoru-images' 
  AND public.has_role(auth.uid(), 'admin')
);

-- Create trigger to update timestamp
CREATE OR REPLACE FUNCTION update_system_settings_timestamp()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER update_system_settings_timestamp
BEFORE UPDATE ON public.system_settings
FOR EACH ROW
EXECUTE FUNCTION update_system_settings_timestamp();