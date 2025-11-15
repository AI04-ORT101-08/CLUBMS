-- Create enum for departments
CREATE TYPE public.department_type AS ENUM ('nhân sự', 'media', 'content', 'tài chính', 'design');

-- Create members table
CREATE TABLE public.members (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  mssv TEXT NOT NULL UNIQUE,
  khoa TEXT,
  department public.department_type NOT NULL,
  email TEXT,
  phone TEXT,
  created_at TIMESTAMPTZ DEFAULT now() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT now() NOT NULL
);

-- Enable RLS
ALTER TABLE public.members ENABLE ROW LEVEL SECURITY;

-- RLS policies (allow all authenticated users to manage members)
CREATE POLICY "Authenticated users can view members"
  ON public.members FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Authenticated users can insert members"
  ON public.members FOR INSERT
  TO authenticated
  WITH CHECK (true);

CREATE POLICY "Authenticated users can update members"
  ON public.members FOR UPDATE
  TO authenticated
  USING (true);

CREATE POLICY "Authenticated users can delete members"
  ON public.members FOR DELETE
  TO authenticated
  USING (true);

-- Function to auto-generate khoa from mssv
CREATE OR REPLACE FUNCTION public.generate_khoa_from_mssv()
RETURNS TRIGGER AS $$
BEGIN
  -- Extract 2 digits from position 3-4 of mssv (after 2 letters)
  -- Format: AAXXXXXX -> extract XX from positions 3-4
  IF LENGTH(NEW.mssv) >= 4 THEN
    NEW.khoa := 'K' || SUBSTRING(NEW.mssv FROM 3 FOR 2);
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger to auto-generate khoa before insert or update
CREATE TRIGGER set_khoa_from_mssv
  BEFORE INSERT OR UPDATE ON public.members
  FOR EACH ROW
  EXECUTE FUNCTION public.generate_khoa_from_mssv();

-- Function to update updated_at timestamp
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger to auto-update updated_at
CREATE TRIGGER update_members_updated_at
  BEFORE UPDATE ON public.members
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();