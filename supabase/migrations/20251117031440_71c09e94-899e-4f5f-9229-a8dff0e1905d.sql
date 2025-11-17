-- Fix function search path security issue
DROP TRIGGER IF EXISTS update_system_settings_timestamp ON public.system_settings;
DROP FUNCTION IF EXISTS update_system_settings_timestamp();

CREATE OR REPLACE FUNCTION update_system_settings_timestamp()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

CREATE TRIGGER update_system_settings_timestamp
BEFORE UPDATE ON public.system_settings
FOR EACH ROW
EXECUTE FUNCTION update_system_settings_timestamp();