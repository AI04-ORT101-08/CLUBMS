import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { SMTPClient } from "https://deno.land/x/denomailer@1.6.0/mod.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

interface TicketEmailRequest {
  registrationId: string;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { registrationId }: TicketEmailRequest = await req.json();

    if (!registrationId) {
      throw new Error('registrationId is required');
    }

    console.log('Sending ticket email for registration:', registrationId);

    const supabaseAdmin = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    );

    // Get registration details
    const { data: registration, error: regError } = await supabaseAdmin
      .from('event_registrations')
      .select(`
        *,
        events:event_id (
          title,
          event_date,
          location,
          description
        )
      `)
      .eq('id', registrationId)
      .single();

    if (regError || !registration) {
      console.error('Error fetching registration:', regError);
      throw new Error('Registration not found');
    }

    // Get tickets for this registration
    const { data: tickets, error: ticketsError } = await supabaseAdmin
      .from('tickets')
      .select('*')
      .eq('registration_id', registrationId);

    if (ticketsError) {
      console.error('Error fetching tickets:', ticketsError);
      throw new Error('Tickets not found');
    }

    console.log(`Found ${tickets?.length || 0} tickets for registration`);

    // Format event date
    const eventDate = new Date(registration.events.event_date);
    const formattedDate = eventDate.toLocaleDateString('vi-VN', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });

    // Build ticket list HTML
    const ticketListHtml = tickets?.map((ticket, index) => `
      <tr>
        <td style="padding: 12px; border-bottom: 1px solid #eee;">Vé ${index + 1}</td>
        <td style="padding: 12px; border-bottom: 1px solid #eee; font-family: monospace; font-weight: bold;">${ticket.ticket_code}</td>
      </tr>
    `).join('') || '';

    // Create email HTML
    const emailHtml = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
</head>
<body style="margin: 0; padding: 0; font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; background-color: #f5f5f5;">
  <div style="max-width: 600px; margin: 0 auto; padding: 20px;">
    <div style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); padding: 30px; border-radius: 12px 12px 0 0; text-align: center;">
      <h1 style="color: white; margin: 0; font-size: 28px;">🎫 Xác Nhận Vé</h1>
      <p style="color: rgba(255,255,255,0.9); margin: 10px 0 0 0;">Thanh toán thành công!</p>
    </div>
    
    <div style="background: white; padding: 30px; border-radius: 0 0 12px 12px; box-shadow: 0 4px 6px rgba(0,0,0,0.1);">
      <p style="color: #333; font-size: 16px; margin-bottom: 20px;">
        Xin chào <strong>${registration.user_name}</strong>,
      </p>
      
      <p style="color: #666; line-height: 1.6;">
        Cảm ơn bạn đã đăng ký tham gia sự kiện. Dưới đây là thông tin vé của bạn:
      </p>
      
      <div style="background: #f8f9fa; padding: 20px; border-radius: 8px; margin: 20px 0;">
        <h2 style="color: #333; margin: 0 0 15px 0; font-size: 20px;">${registration.events.title}</h2>
        <p style="color: #666; margin: 8px 0;">
          <strong>📅 Thời gian:</strong> ${formattedDate}
        </p>
        ${registration.events.location ? `
        <p style="color: #666; margin: 8px 0;">
          <strong>📍 Địa điểm:</strong> ${registration.events.location}
        </p>
        ` : ''}
        <p style="color: #666; margin: 8px 0;">
          <strong>🎟️ Số lượng vé:</strong> ${registration.quantity}
        </p>
        <p style="color: #666; margin: 8px 0;">
          <strong>💰 Tổng tiền:</strong> ${registration.total_amount.toLocaleString('vi-VN')}đ
        </p>
      </div>
      
      <h3 style="color: #333; margin: 25px 0 15px 0;">Mã vé của bạn:</h3>
      <table style="width: 100%; border-collapse: collapse; background: #f8f9fa; border-radius: 8px; overflow: hidden;">
        <thead>
          <tr style="background: #667eea; color: white;">
            <th style="padding: 12px; text-align: left;">Vé</th>
            <th style="padding: 12px; text-align: left;">Mã vé</th>
          </tr>
        </thead>
        <tbody>
          ${ticketListHtml}
        </tbody>
      </table>
      
      <div style="background: #fff3cd; border: 1px solid #ffc107; padding: 15px; border-radius: 8px; margin-top: 20px;">
        <p style="color: #856404; margin: 0; font-size: 14px;">
          <strong>⚠️ Lưu ý:</strong> Vui lòng giữ lại mã vé này. Bạn sẽ cần xuất trình mã vé khi check-in tại sự kiện.
        </p>
      </div>
      
      <p style="color: #666; margin-top: 25px; line-height: 1.6;">
        Nếu có bất kỳ thắc mắc nào, vui lòng liên hệ với chúng tôi.
      </p>
      
      <p style="color: #666; margin-top: 20px;">
        Trân trọng,<br>
        <strong>Ban Tổ Chức</strong>
      </p>
    </div>
    
    <div style="text-align: center; padding: 20px; color: #999; font-size: 12px;">
      <p>Email này được gửi tự động. Vui lòng không trả lời email này.</p>
    </div>
  </div>
</body>
</html>
    `;

    // Send email via Gmail SMTP
    const smtpUser = Deno.env.get('SMTP_USER');
    const smtpPass = Deno.env.get('SMTP_PASS');

    if (!smtpUser || !smtpPass) {
      throw new Error('SMTP credentials not configured');
    }

    console.log('Connecting to Gmail SMTP...');
    
    const client = new SMTPClient({
      connection: {
        hostname: "smtp.gmail.com",
        port: 465,
        tls: true,
        auth: {
          username: smtpUser,
          password: smtpPass,
        },
      },
    });

    console.log('Sending email to:', registration.user_email);

    await client.send({
      from: smtpUser,
      to: registration.user_email,
      subject: `🎫 Xác nhận vé - ${registration.events.title}`,
      html: emailHtml,
    });

    await client.close();

    console.log('Email sent successfully!');

    return new Response(
      JSON.stringify({ 
        success: true, 
        message: 'Ticket confirmation email sent successfully' 
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('Error in send-ticket-email function:', error);
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    return new Response(
      JSON.stringify({ error: errorMessage }),
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }
});
