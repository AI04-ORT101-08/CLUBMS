-- Add template_styles column for storing QR and code colors
ALTER TABLE public.events 
ADD COLUMN IF NOT EXISTS template_styles jsonb DEFAULT NULL;

COMMENT ON COLUMN public.events.template_styles IS 'Template styles: {qrBgColor, qrColor, codeBgColor, codeColor}';