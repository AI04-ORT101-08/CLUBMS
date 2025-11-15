-- Fix security warnings by adding search_path to functions

-- Recreate generate_khoa_from_mssv function with search_path
CREATE OR REPLACE FUNCTION public.generate_khoa_from_mssv()
RETURNS TRIGGER 
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Extract 2 digits from position 3-4 of mssv (after 2 letters)
  -- Format: AAXXXXXX -> extract XX from positions 3-4
  IF LENGTH(NEW.mssv) >= 4 THEN
    NEW.khoa := 'K' || SUBSTRING(NEW.mssv FROM 3 FOR 2);
  END IF;
  RETURN NEW;
END;
$$;

-- Recreate update_updated_at_column function with search_path
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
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