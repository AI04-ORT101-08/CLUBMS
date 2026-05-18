import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { SMTPClient } from "https://deno.land/x/denomailer@1.6.0/mod.ts";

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

    const smtpUser = Deno.env.get('SMTP_USER');
    const smtpPass = Deno.env.get('SMTP_PASS');
    if (!smtpUser || !smtpPass) throw new Error('SMTP credentials not configured');

    const client = new SMTPClient({
      connection: {
        hostname: 'smtp.gmail.com',
        port: 465,
        tls: true,
        auth: { username: smtpUser, password: smtpPass },
      },
    });

    const event: any = fptReg.events;
    const price = Number(event?.fpt_paid_ticket_price ?? 0);
    const formattedPrice = new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(price);
    const formattedDate = event?.event_date
      ? new Date(event.event_date).toLocaleString('vi-VN', { dateStyle: 'full', timeStyle: 'short' })
      : '';

    const paymentUrl = `${APP_BASE_URL}/payment/fpt/${fptReg.payment_token}`;

    const html = `
<!DOCTYPE html>
<html lang="vi"><head><meta charset="UTF-8"></head>
<body style="margin:0;padding:0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;background-color:#f5f5f5">
  <div style="max-width:600px;margin:0 auto;padding:20px">
    <div style="background:linear-gradient(135deg,#f59e0b 0%,#d97706 100%);padding:30px;border-radius:12px 12px 0 0;text-align:center">
      <h1 style="color:white;margin:0;font-size:22px">🎓 Vé SV FPT đã được duyệt</h1>
    </div>
    <div style="background:white;padding:30px;border-radius:0 0 12px 12px">
      <p style="color:#333;font-size:16px">Xin chào <strong>${fptReg.student_name}</strong>,</p>
      <p style="color:#666;line-height:1.6">Đơn đăng ký vé SV FPT (trả phí) của bạn đã được duyệt. Vui lòng thanh toán để nhận vé.</p>

      <div style="background:#fffbeb;padding:20px;border-radius:8px;margin:20px 0;border-left:4px solid #f59e0b">
        <h3 style="margin:0 0 10px 0;color:#333">${event?.title ?? ''}</h3>
        ${formattedDate ? `<p style="margin:4px 0;color:#666;font-size:13px">🗓️ ${formattedDate}</p>` : ''}
        ${event?.location ? `<p style="margin:4px 0;color:#666;font-size:13px">📍 ${event.location}</p>` : ''}
        <p style="margin:12px 0 4px 0;color:#666;font-size:13px">Sinh viên: <strong>${fptReg.student_name}</strong> (${fptReg.mssv} • ${fptReg.class_name} • ${fptReg.khoa})</p>
        <p style="margin:4px 0;color:#666;font-size:13px">Email: ${fptReg.email}</p>
        <p style="margin:14px 0 4px 0;color:#666">Tổng thanh toán:</p>
        <p style="margin:0;font-size:28px;font-weight:bold;color:#d97706">${formattedPrice}</p>
      </div>

      <div style="text-align:center;margin:28px 0">
        <a href="${paymentUrl}" style="display:inline-block;background:#f59e0b;color:white;padding:14px 28px;border-radius:8px;text-decoration:none;font-weight:bold;font-size:15px">
          💳 Thanh toán ngay
        </a>
      </div>

      <p style="color:#666;font-size:13px;line-height:1.6">Hoặc mở link sau trên trình duyệt:<br/>
        <a href="${paymentUrl}" style="color:#d97706;word-break:break-all">${paymentUrl}</a>
      </p>

      <p style="color:#999;font-size:12px;margin-top:30px">Email tự động — vui lòng không trả lời.</p>
    </div>
  </div>
</body></html>`;

    await client.send({
      from: smtpUser,
      to: fptReg.email,
      subject: `[Mirai JC] Link thanh toán vé SV FPT - ${event?.title ?? ''}`,
      html,
    });
    await client.close();

    return new Response(JSON.stringify({ success: true }), {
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