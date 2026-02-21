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

// Generate QR code as base64 PNG data URL, then extract raw bytes
async function generateQRCodeBuffer(data: string): Promise<Uint8Array> {
  try {
    const dataUrl: string = await QRCode.toDataURL(JSON.stringify(data), {
      width: 200,
      margin: 1,
      color: {
        dark: '#000000',
        light: '#ffffff',
      },
      type: 'image/png',
    });
    // dataUrl is "data:image/png;base64,iVBOR..."
    const base64 = dataUrl.split(',')[1];
    const binaryStr = atob(base64);
    const bytes = new Uint8Array(binaryStr.length);
    for (let i = 0; i < binaryStr.length; i++) {
      bytes[i] = binaryStr.charCodeAt(i);
    }
    return bytes;
  } catch (error) {
    console.error('Error generating QR code:', error);
    throw error;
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

    // Get the app base URL from env or use default
    const appBaseUrl = Deno.env.get('APP_BASE_URL') || 'https://miraijc.lovable.app';

    // Generate QR codes for each ticket and prepare attachments
    const attachments: Array<{
      filename: string;
      content: Uint8Array;
      encoding: "binary";
      contentType: string;
      cid: string;
    }> = [];

    const ticketCardsHtmlArray: string[] = [];

    for (let index = 0; index < (tickets?.length || 0); index++) {
      const ticket = tickets![index];
      const cid = `qrcode-${index}@ticket`;
      
      // Build secure viewing link
      const ticketViewUrl = `${appBaseUrl}/ticket-view/${ticket.id}?token=${ticket.view_token || ''}`;

      try {
        const qrBuffer = await generateQRCodeBuffer(ticket.qr_data);
        
        attachments.push({
          filename: `qr-${ticket.ticket_code}.png`,
          content: qrBuffer,
          encoding: "binary",
          contentType: 'image/png',
          cid: cid,
        });

        const ticketHtml = `<div style="background:white;border:2px solid #e5e7eb;border-radius:12px;margin:20px 0;overflow:hidden;page-break-inside:avoid"><div style="background:linear-gradient(135deg,#667eea 0%,#764ba2 100%);padding:20px;color:white"><h3 style="margin:0;font-size:18px">Ve ${index + 1} / ${tickets!.length}</h3><p style="margin:5px 0 0 0;opacity:0.9;font-size:14px">${registration.events.title}</p></div><div style="padding:20px"><table style="width:100%"><tr><td style="vertical-align:top;padding-right:20px"><p style="margin:0 0 10px 0;color:#666;font-size:12px">MA VE</p><p style="margin:0 0 20px 0;font-size:32px;font-weight:bold;font-family:monospace;color:#667eea;letter-spacing:2px">${ticket.ticket_code}</p><p style="margin:0 0 5px 0;color:#666;font-size:12px">NGUOI THAM DU</p><p style="margin:0 0 15px 0;font-weight:600">${ticket.user_name}</p><p style="margin:0 0 5px 0;color:#666;font-size:12px">EMAIL</p><p style="margin:0 0 15px 0;color:#333">${ticket.user_email}</p><p style="margin:0 0 5px 0;color:#666;font-size:12px">THOI GIAN</p><p style="margin:0;color:#333">${formattedDate}</p>${registration.events.location ? `<p style="margin:15px 0 5px 0;color:#666;font-size:12px">DIA DIEM</p><p style="margin:0;color:#333">${registration.events.location}</p>` : ''}</td><td style="text-align:center;vertical-align:top;width:180px"><img src="cid:${cid}" alt="QR Code" width="150" height="150" style="width:150px;height:150px;border:1px solid #eee;border-radius:8px;display:block;margin:0 auto" /><p style="margin:10px 0 0 0;color:#666;font-size:12px">Quet ma de check-in</p></td></tr></table><div style="margin-top:20px;text-align:center"><a href="${ticketViewUrl}" style="display:inline-block;background:linear-gradient(135deg,#667eea 0%,#764ba2 100%);color:white;text-decoration:none;padding:12px 30px;border-radius:8px;font-weight:600;font-size:16px">Xem ve truc tuyen</a><p style="margin:8px 0 0 0;color:#999;font-size:11px">Link bao mat - Chi xem duoc tren 1 thiet bi</p></div></div><div style="background:#f8f9fa;padding:12px 20px;border-top:1px dashed #e5e7eb"><p style="margin:0;color:#666;font-size:11px;text-align:center">Vui long xuat trinh ma ve hoac ma QR khi check-in tai su kien</p></div></div>`;
        
        ticketCardsHtmlArray.push(ticketHtml);
      } catch (qrError) {
        console.error(`Error generating QR for ticket ${index}:`, qrError);
      }
    }

    const ticketCardsHtml = ticketCardsHtmlArray.join('');

    // Create email HTML
    const emailHtml = `<!DOCTYPE html><html lang="vi"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"><title>Ve Su Kien</title></head><body style="margin:0;padding:0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;background-color:#f5f5f5"><div style="max-width:650px;margin:0 auto;padding:20px"><div style="background:linear-gradient(135deg,#667eea 0%,#764ba2 100%);padding:30px;border-radius:12px 12px 0 0;text-align:center"><h1 style="color:white;margin:0;font-size:28px">Xac Nhan Ve Thanh Cong!</h1><p style="color:rgba(255,255,255,0.9);margin:10px 0 0 0">Thanh toan da duoc xac nhan</p></div><div style="background:white;padding:30px;border-radius:0 0 12px 12px;box-shadow:0 4px 6px rgba(0,0,0,0.1)"><p style="color:#333;font-size:16px;margin-bottom:20px">Xin chao <strong>${registration.user_name}</strong>,</p><p style="color:#666;line-height:1.6">Cam on ban da dang ky tham gia su kien <strong>${registration.events.title}</strong>. Thanh toan cua ban da duoc xac nhan thanh cong!</p><div style="background:#f8f9fa;padding:20px;border-radius:8px;margin:20px 0"><h3 style="margin:0 0 15px 0;color:#333">Thong tin don hang</h3><table style="width:100%;border-collapse:collapse"><tr><td style="padding:8px 0;color:#666">Su kien:</td><td style="padding:8px 0;text-align:right;font-weight:600">${registration.events.title}</td></tr><tr><td style="padding:8px 0;color:#666">So luong ve:</td><td style="padding:8px 0;text-align:right;font-weight:600">${registration.quantity}</td></tr><tr><td style="padding:8px 0;color:#666">Tong tien:</td><td style="padding:8px 0;text-align:right;font-weight:600;color:#667eea">${registration.total_amount.toLocaleString('vi-VN')}d</td></tr><tr><td style="padding:8px 0;color:#666">Ma giao dich:</td><td style="padding:8px 0;text-align:right;font-family:monospace">${registration.transaction_code || registrationId.slice(0, 8).toUpperCase()}</td></tr></table></div><h2 style="color:#333;margin:30px 0 15px 0;font-size:20px">Ve cua ban</h2><p style="color:#666;margin-bottom:20px;font-size:14px">Duoi day la ${tickets?.length || 0} ve cua ban. Moi ve co ma QR rieng de check-in.</p>${ticketCardsHtml}<div style="background:#fff3cd;border:1px solid #ffc107;padding:15px;border-radius:8px;margin-top:25px"><h4 style="color:#856404;margin:0 0 10px 0">Luu y quan trong</h4><ul style="color:#856404;margin:0;padding-left:20px;font-size:14px"><li style="margin-bottom:5px">Vui long giu lai email nay hoac luu anh ve de xuat trinh khi check-in</li><li style="margin-bottom:5px">Moi ma ve chi duoc su dung mot lan</li><li style="margin-bottom:5px">Den dung gio de khong bo lo su kien</li><li>Neu co thac mac, vui long lien he ban to chuc</li></ul></div><p style="color:#666;margin-top:25px;line-height:1.6">Chung toi rat mong duoc gap ban tai su kien!</p><p style="color:#666;margin-top:20px">Tran trong,<br><strong>Ban To Chuc</strong></p></div><div style="text-align:center;padding:20px;color:#999;font-size:12px"><p>Email nay duoc gui tu dong. Vui long khong tra loi email nay.</p><p style="margin-top:5px">© ${new Date().getFullYear()} - All rights reserved</p></div></div></body></html>`;

    // Send email via Gmail SMTP
    const smtpUser = Deno.env.get('SMTP_USER');
    const smtpPass = Deno.env.get('SMTP_PASS');

    if (!smtpUser || !smtpPass) {
      throw new Error('SMTP credentials not configured');
    }

    console.log('Connecting to Gmail SMTP...');
    console.log(`Prepared ${attachments.length} QR code attachments`);
    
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
      subject: `Ve su kien - ${registration.events.title} (${tickets?.length || 0} ve)`,
      html: emailHtml,
      attachments: attachments,
    });

    await client.close();

    console.log('Email sent successfully with inline QR code attachments!');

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
