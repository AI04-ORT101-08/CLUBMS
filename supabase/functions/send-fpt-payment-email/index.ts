import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const APP_BASE_URL = 'https://miraijc.id.vn';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { fptRegistrationId } = await req.json();
    if (!fptRegistrationId) throw new Error('fptRegistrationId is required');

    const supabaseAdmin = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    );

    const { data: fptReg, error: fptErr } = await supabaseAdmin
      .from('fpt_student_registrations')
      .select('*, events:event_id(title, event_date, location, fpt_paid_ticket_price)')
      .eq('id', fptRegistrationId)
      .single();

    if (fptErr || !fptReg) throw new Error('Registration not found');
    if (!fptReg.payment_token) throw new Error('Missing payment token');

    const event: any = fptReg.events;
    const price = Number(event?.fpt_paid_ticket_price ?? 0);
    const formattedPrice = new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(price);
    const formattedDate = event?.event_date
      ? new Date(event.event_date).toLocaleString('vi-VN', { dateStyle: 'full', timeStyle: 'short' })
      : '';

    const paymentUrl = `${APP_BASE_URL}/payment/fpt/${fptReg.payment_token}`;

    const { data: sendData, error: sendErr } = await supabaseAdmin.functions.invoke(
      'send-transactional-email',
      {
        body: {
          templateName: 'fpt-payment-link',
          recipientEmail: fptReg.email,
          idempotencyKey: `fpt-payment-${fptReg.id}-${fptReg.payment_token}`,
          templateData: {
            studentName: fptReg.student_name,
            mssv: fptReg.mssv,
            className: fptReg.class_name,
            khoa: fptReg.khoa,
            email: fptReg.email,
            eventTitle: event?.title ?? '',
            eventDate: formattedDate,
            eventLocation: event?.location ?? '',
            formattedPrice,
            paymentUrl,
          },
        },
      },
    );
    if (sendErr) throw sendErr;

    const { error: updateErr } = await supabaseAdmin
      .from('fpt_student_registrations')
      .update({
        payment_link_sent_count: Number(fptReg.payment_link_sent_count ?? 0) + 1,
        payment_link_last_sent_at: new Date().toISOString(),
      })
      .eq('id', fptReg.id);
    if (updateErr) throw updateErr;

    return new Response(JSON.stringify({ success: true, sendData }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (error) {
    console.error('send-fpt-payment-email error:', error);
    const msg = error instanceof Error ? error.message : 'Unknown error';
    return new Response(JSON.stringify({ error: msg }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});