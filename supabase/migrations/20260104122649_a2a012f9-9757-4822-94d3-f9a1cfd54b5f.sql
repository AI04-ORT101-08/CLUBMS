-- Add shopping mode configuration to google_sheets table
ALTER TABLE public.google_sheets 
ADD COLUMN shopping_mode_config JSONB DEFAULT NULL;

-- Create a comment to describe the structure
COMMENT ON COLUMN public.google_sheets.shopping_mode_config IS 'Configuration for shopping mode: { enabled: boolean, columns: { product_name: string, price: string, quantity: string, total: string }, assigned_members: string[], assigned_departments: string[] }';