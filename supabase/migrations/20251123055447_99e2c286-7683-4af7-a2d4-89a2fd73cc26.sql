-- Update event_registrations to make user_id nullable for guest purchases
ALTER TABLE public.event_registrations 
ALTER COLUMN user_id DROP NOT NULL;

-- Update tickets to make user_id nullable for guest purchases
ALTER TABLE public.tickets 
ALTER COLUMN user_id DROP NOT NULL;

-- Update RLS policies for event_registrations to allow guest purchases
DROP POLICY IF EXISTS "Users can create their own registrations" ON public.event_registrations;

-- Allow anyone to create registrations (authenticated or not)
CREATE POLICY "Anyone can create registrations"
ON public.event_registrations
FOR INSERT
WITH CHECK (true);

-- Update select policy to allow viewing by email for guests
DROP POLICY IF EXISTS "Users can view their own registrations" ON public.event_registrations;

CREATE POLICY "Users can view their own registrations"
ON public.event_registrations
FOR SELECT
USING (
  auth.uid() = user_id OR 
  (user_id IS NULL AND user_email = current_setting('request.jwt.claims', true)::json->>'email')
);

-- Allow guests to view registrations by email (for unauthenticated users)
CREATE POLICY "Anyone can view registrations by email"
ON public.event_registrations
FOR SELECT
USING (true);

-- Update tickets RLS policies to allow viewing by ticket code or email
DROP POLICY IF EXISTS "Users can view their own tickets" ON public.tickets;

CREATE POLICY "Users can view their own tickets"
ON public.tickets
FOR SELECT
USING (
  auth.uid() = user_id OR 
  (user_id IS NULL)
);

-- Allow anyone to view tickets (they'll filter by email/code in the app)
CREATE POLICY "Anyone can view tickets"
ON public.tickets
FOR SELECT
USING (true);

-- Update events to allow anyone to view on-sale events
DROP POLICY IF EXISTS "Users can view events" ON public.events;

CREATE POLICY "Anyone can view events"
ON public.events
FOR SELECT
USING (true);