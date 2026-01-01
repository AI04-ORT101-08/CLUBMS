-- Add columns for manual template positioning
ALTER TABLE public.events 
ADD COLUMN IF NOT EXISTS template_setup_mode text DEFAULT 'color' CHECK (template_setup_mode IN ('color', 'manual')),
ADD COLUMN IF NOT EXISTS qr_position jsonb DEFAULT NULL,
ADD COLUMN IF NOT EXISTS code_position jsonb DEFAULT NULL;

COMMENT ON COLUMN public.events.template_setup_mode IS 'Template setup mode: color (marker-based) or manual (drag-and-drop)';
COMMENT ON COLUMN public.events.qr_position IS 'QR code position and size: {x, y, width, height}';
COMMENT ON COLUMN public.events.code_position IS 'Ticket code position and size: {x, y, width, height}';