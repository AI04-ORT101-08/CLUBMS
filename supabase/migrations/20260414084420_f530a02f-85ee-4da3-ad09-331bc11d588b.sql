
CREATE OR REPLACE FUNCTION public.generate_tickets_atomic(
  p_registration_id uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_registration record;
  v_quantity int;
  v_existing_count int;
  v_ticket_code text;
  v_result jsonb := '[]'::jsonb;
  v_letters text := 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  v_numbers text := '0123456789';
  v_code_exists boolean;
  v_attempts int;
  v_view_token uuid;
  v_ticket record;
BEGIN
  -- Advisory lock based on registration UUID to prevent concurrent execution
  PERFORM pg_advisory_xact_lock(('x' || left(replace(p_registration_id::text, '-', ''), 15))::bit(64)::bigint);

  -- Check existing tickets
  SELECT count(*) INTO v_existing_count
  FROM tickets
  WHERE registration_id = p_registration_id;

  IF v_existing_count > 0 THEN
    SELECT jsonb_agg(jsonb_build_object(
      'id', t.id,
      'ticket_code', t.ticket_code,
      'already_existed', true
    ))
    INTO v_result
    FROM tickets t
    WHERE t.registration_id = p_registration_id;
    
    RETURN v_result;
  END IF;

  -- Get registration details
  SELECT er.*, e.title as event_title
  INTO v_registration
  FROM event_registrations er
  JOIN events e ON e.id = er.event_id
  WHERE er.id = p_registration_id;

  IF v_registration IS NULL THEN
    RAISE EXCEPTION 'Registration not found: %', p_registration_id;
  END IF;

  v_quantity := COALESCE(v_registration.quantity, 1);

  FOR i IN 1..v_quantity LOOP
    v_attempts := 0;
    v_code_exists := true;

    WHILE v_code_exists AND v_attempts < 10 LOOP
      v_ticket_code := '';
      FOR j IN 1..3 LOOP
        v_ticket_code := v_ticket_code || substr(v_letters, floor(random() * 26 + 1)::int, 1);
      END LOOP;
      FOR j IN 1..4 LOOP
        v_ticket_code := v_ticket_code || substr(v_numbers, floor(random() * 10 + 1)::int, 1);
      END LOOP;

      SELECT EXISTS(SELECT 1 FROM tickets WHERE ticket_code = v_ticket_code) INTO v_code_exists;
      v_attempts := v_attempts + 1;
    END LOOP;

    IF v_code_exists THEN
      RAISE EXCEPTION 'Failed to generate unique ticket code after 10 attempts';
    END IF;

    v_view_token := gen_random_uuid();

    INSERT INTO tickets (
      ticket_code, event_id, registration_id, user_id,
      user_name, user_email, qr_data, view_token
    ) VALUES (
      v_ticket_code,
      v_registration.event_id,
      p_registration_id,
      v_registration.user_id,
      v_registration.user_name,
      v_registration.user_email,
      jsonb_build_object(
        'ticketCode', v_ticket_code,
        'eventId', v_registration.event_id,
        'eventTitle', v_registration.event_title,
        'userName', v_registration.user_name,
        'userEmail', v_registration.user_email,
        'registrationId', p_registration_id,
        'ticketNumber', i,
        'totalTickets', v_quantity
      ),
      v_view_token
    )
    RETURNING * INTO v_ticket;

    v_result := v_result || jsonb_build_object(
      'id', v_ticket.id,
      'ticket_code', v_ticket.ticket_code,
      'view_token', v_view_token::text,
      'already_existed', false
    );
  END LOOP;

  RETURN v_result;
END;
$$;
