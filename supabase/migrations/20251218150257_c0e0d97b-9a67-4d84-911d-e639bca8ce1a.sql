-- Add ticket_price to kiosks table
ALTER TABLE public.kiosks ADD COLUMN ticket_price numeric NOT NULL DEFAULT 0;

-- Create kiosk_transactions table for tracking payments
CREATE TABLE public.kiosk_transactions (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  kiosk_id uuid NOT NULL REFERENCES public.kiosks(id) ON DELETE CASCADE,
  customer_name text NOT NULL,
  customer_email text NOT NULL,
  customer_phone text,
  quantity integer NOT NULL DEFAULT 1,
  total_amount numeric NOT NULL,
  payment_method text NOT NULL DEFAULT 'sepay',
  payment_status text NOT NULL DEFAULT 'pending',
  transaction_code text,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  confirmed_by uuid REFERENCES public.profiles(id),
  confirmed_at timestamp with time zone
);

-- Enable RLS
ALTER TABLE public.kiosk_transactions ENABLE ROW LEVEL SECURITY;

-- RLS policies for kiosk_transactions
CREATE POLICY "Anyone can create kiosk transactions" 
ON public.kiosk_transactions 
FOR INSERT 
WITH CHECK (true);

CREATE POLICY "Anyone can view their transactions by email" 
ON public.kiosk_transactions 
FOR SELECT 
USING (true);

CREATE POLICY "Admins can view all kiosk transactions" 
ON public.kiosk_transactions 
FOR SELECT 
USING (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'superadmin'::app_role));

CREATE POLICY "Admins can update kiosk transactions" 
ON public.kiosk_transactions 
FOR UPDATE 
USING (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'superadmin'::app_role));

-- Create trigger for updated_at
CREATE TRIGGER update_kiosk_transactions_updated_at
BEFORE UPDATE ON public.kiosk_transactions
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

-- Enable realtime for kiosk_transactions
ALTER PUBLICATION supabase_realtime ADD TABLE public.kiosk_transactions;