import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { SMTPClient } from "https://deno.land/x/denomailer@1.6.0/mod.ts";
import QRCode from "https://esm.sh/qrcode@1.5.3";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

interface TicketEmailRequest {
  registrationId: string;
}

// Generate QR code as base64 data URL
async function generateQRCodeBase64(data: string): Promise<string> {
  try {
    const qrDataUrl = await QRCode.toDataURL(JSON.stringify(data), {
      width: 200,
      margin: 1,
      color: {
        dark: '#000000',
        light: '#ffffff',
      },
    });
    return qrDataUrl;
  } catch (error) {
    console.error('Error generating QR code:', error);
    return '';
  }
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

    // Generate QR codes for each ticket and build ticket cards HTML
    const ticketCardsPromises = tickets?.map(async (ticket, index) => {
      const qrDataUrl = await generateQRCodeBase64(ticket.qr_data);
      
      return `
        <div style="background: white; border: 2px solid #e5e7eb; border-radius: 12px; margin: 20px 0; overflow: hidden; page-break-inside: avoid;">
          <!-- Ticket Header -->
          <div style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); padding: 20px; color: white;">
            <h3 style="margin: 0; font-size: 18px;">Vé ${index + 1} / ${tickets.length}</h3>
            <p style="margin: 5px 0 0 0; opacity: 0.9; font-size: 14px;">${registration.events.title}</p>
          </div>
          
          <!-- Ticket Body -->
          <div style="padding: 20px; display: flex; flex-wrap: wrap;">
            <div style="flex: 1; min-width: 200px;">
              <p style="margin: 0 0 10px 0; color: #666; font-size: 12px;">MÃ VÉ</p>
              <p style="margin: 0 0 20px 0; font-size: 32px; font-weight: bold; font-family: monospace; color: #667eea; letter-spacing: 2px;">${ticket.ticket_code}</p>
              
              <p style="margin: 0 0 5px 0; color: #666; font-size: 12px;">NGƯỜI THAM DỰ</p>
              <p style="margin: 0 0 15px 0; font-weight: 600;">${ticket.user_name}</p>
              
              <p style="margin: 0 0 5px 0; color: #666; font-size: 12px;">EMAIL</p>
              <p style="margin: 0 0 15px 0; color: #333;">${ticket.user_email}</p>
              
              <p style="margin: 0 0 5px 0; color: #666; font-size: 12px;">THỜI GIAN</p>
              <p style="margin: 0; color: #333;">${formattedDate}</p>
              
              ${registration.events.location ? `
              <p style="margin: 15px 0 5px 0; color: #666; font-size: 12px;">ĐỊA ĐIỂM</p>
              <p style="margin: 0; color: #333;">${registration.events.location}</p>
              ` : ''}
            </div>
            
            <div style="text-align: center; padding: 10px;">
              <img src="${qrDataUrl}" alt="QR Code" style="width: 150px; height: 150px; border: 1px solid #eee; border-radius: 8px;" />
              <p style="margin: 10px 0 0 0; color: #666; font-size: 12px;">Quét mã để check-in</p>
            </div>
          </div>
          
          <!-- Ticket Footer -->
          <div style="background: #f8f9fa; padding: 12px 20px; border-top: 1px dashed #e5e7eb;">
            <p style="margin: 0; color: #666; font-size: 11px; text-align: center;">
              ⚠️ Vui lòng xuất trình mã vé hoặc mã QR khi check-in tại sự kiện
            </p>
          </div>
        </div>
      `;
    }) || [];

    const ticketCardsHtml = (await Promise.all(ticketCardsPromises)).join('');

    // Create email HTML
    const emailHtml = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
</head>
<body style="margin: 0; padding: 0; font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; background-color: #f5f5f5;">
  <div style="max-width: 650px; margin: 0 auto; padding: 20px;">
    <!-- Header -->
    <div style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); padding: 30px; border-radius: 12px 12px 0 0; text-align: center;">
      <h1 style="color: white; margin: 0; font-size: 28px;">🎫 Xác Nhận Vé Thành Công!</h1>
      <p style="color: rgba(255,255,255,0.9); margin: 10px 0 0 0;">Thanh toán đã được xác nhận</p>
    </div>
    
    <!-- Content -->
    <div style="background: white; padding: 30px; border-radius: 0 0 12px 12px; box-shadow: 0 4px 6px rgba(0,0,0,0.1);">
      <p style="color: #333; font-size: 16px; margin-bottom: 20px;">
        Xin chào <strong>${registration.user_name}</strong>,
      </p>
      
      <p style="color: #666; line-height: 1.6;">
        Cảm ơn bạn đã đăng ký tham gia sự kiện <strong>${registration.events.title}</strong>. 
        Thanh toán của bạn đã được xác nhận thành công!
      </p>
      
      <!-- Order Summary -->
      <div style="background: #f8f9fa; padding: 20px; border-radius: 8px; margin: 20px 0;">
        <h3 style="margin: 0 0 15px 0; color: #333;">📋 Thông tin đơn hàng</h3>
        <table style="width: 100%; border-collapse: collapse;">
          <tr>
            <td style="padding: 8px 0; color: #666;">Sự kiện:</td>
            <td style="padding: 8px 0; text-align: right; font-weight: 600;">${registration.events.title}</td>
          </tr>
          <tr>
            <td style="padding: 8px 0; color: #666;">Số lượng vé:</td>
            <td style="padding: 8px 0; text-align: right; font-weight: 600;">${registration.quantity}</td>
          </tr>
          <tr>
            <td style="padding: 8px 0; color: #666;">Tổng tiền:</td>
            <td style="padding: 8px 0; text-align: right; font-weight: 600; color: #667eea;">${registration.total_amount.toLocaleString('vi-VN')}đ</td>
          </tr>
          <tr>
            <td style="padding: 8px 0; color: #666;">Mã giao dịch:</td>
            <td style="padding: 8px 0; text-align: right; font-family: monospace;">${registration.transaction_code || registrationId.slice(0, 8).toUpperCase()}</td>
          </tr>
        </table>
      </div>
      
      <!-- Tickets Section -->
      <h2 style="color: #333; margin: 30px 0 15px 0; font-size: 20px;">🎟️ Vé của bạn</h2>
      <p style="color: #666; margin-bottom: 20px; font-size: 14px;">
        Dưới đây là ${tickets?.length || 0} vé của bạn. Mỗi vé có mã QR riêng để check-in.
      </p>
      
      ${ticketCardsHtml}
      
      <!-- Important Notice -->
      <div style="background: #fff3cd; border: 1px solid #ffc107; padding: 15px; border-radius: 8px; margin-top: 25px;">
        <h4 style="color: #856404; margin: 0 0 10px 0;">⚠️ Lưu ý quan trọng</h4>
        <ul style="color: #856404; margin: 0; padding-left: 20px; font-size: 14px;">
          <li style="margin-bottom: 5px;">Vui lòng giữ lại email này hoặc lưu ảnh vé để xuất trình khi check-in</li>
          <li style="margin-bottom: 5px;">Mỗi mã vé chỉ được sử dụng một lần</li>
          <li style="margin-bottom: 5px;">Đến đúng giờ để không bỏ lỡ sự kiện</li>
          <li>Nếu có thắc mắc, vui lòng liên hệ ban tổ chức</li>
        </ul>
      </div>
      
      <p style="color: #666; margin-top: 25px; line-height: 1.6;">
        Chúng tôi rất mong được gặp bạn tại sự kiện!
      </p>
      
      <p style="color: #666; margin-top: 20px;">
        Trân trọng,<br>
        <strong>Ban Tổ Chức</strong>
      </p>
    </div>
    
    <!-- Footer -->
    <div style="text-align: center; padding: 20px; color: #999; font-size: 12px;">
      <p>Email này được gửi tự động. Vui lòng không trả lời email này.</p>
      <p style="margin-top: 5px;">© ${new Date().getFullYear()} - All rights reserved</p>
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
      subject: `🎫 Vé sự kiện - ${registration.events.title} (${tickets?.length || 0} vé)`,
      html: emailHtml,
    });

    await client.close();

    console.log('Email sent successfully with ticket QR codes!');

    return new Response(
      JSON.stringify({ 
        success: true, 
        message: 'Ticket confirmation email with QR codes sent successfully',
        ticketCount: tickets?.length || 0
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
