-- Allow admins and superadmins to insert fund_payments for manual confirmation
CREATE POLICY "Admins can insert fund_payments"
ON public.fund_payments
FOR INSERT
TO authenticated
WITH CHECK (
  public.has_role(auth.uid(), 'admin') OR 
  public.has_role(auth.uid(), 'superadmin')
);

-- Allow admins and superadmins to update fund_payments
CREATE POLICY "Admins can update fund_payments"
ON public.fund_payments
FOR UPDATE
TO authenticated
USING (
  public.has_role(auth.uid(), 'admin') OR 
  public.has_role(auth.uid(), 'superadmin')
);

-- Allow admins and superadmins to delete fund_payments
CREATE POLICY "Admins can delete fund_payments"
ON public.fund_payments
FOR DELETE
TO authenticated
USING (
  public.has_role(auth.uid(), 'admin') OR 
  public.has_role(auth.uid(), 'superadmin')
);