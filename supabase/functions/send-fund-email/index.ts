import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { SMTPClient } from "https://deno.land/x/denomailer@1.6.0/mod.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

interface SendFundEmailRequest {
  type: 'fund_created' | 'payment_success' | 'payment_reminder';
  fundId: string;
  recipientEmail?: string;
  recipientName?: string;
  paymentAmount?: number;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { type, fundId, recipientEmail, recipientName, paymentAmount }: SendFundEmailRequest = await req.json();

    console.log(`Processing ${type} email for fund:`, fundId);

    const supabaseAdmin = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    );

    // Get fund details
    const { data: fund, error: fundError } = await supabaseAdmin
      .from('club_funds')
      .select('*')
      .eq('id', fundId)
      .single();

    if (fundError || !fund) {
      console.error('Error fetching fund:', fundError);
      throw new Error('Fund not found');
    }

    const smtpUser = Deno.env.get('SMTP_USER');
    const smtpPass = Deno.env.get('SMTP_PASS');

    if (!smtpUser || !smtpPass) {
      throw new Error('SMTP credentials not configured');
    }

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

    const formatCurrency = (amount: number) => {
      return new Intl.NumberFormat('vi-VN', {
        style: 'currency',
        currency: 'VND'
      }).format(amount);
    };

    let emailsSent = 0;

    if (type === 'fund_created') {
      // Get all members with email to notify
      const { data: members, error: membersError } = await supabaseAdmin
        .from('members')
        .select('email, name')
        .not('email', 'is', null);

      if (membersError) {
        console.error('Error fetching members:', membersError);
        throw new Error('Failed to fetch members');
      }

      console.log(`Found ${members?.length || 0} members to notify`);

      for (const member of members || []) {
        if (!member.email) continue;

        const emailHtml = `
<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
</head>
<body style="margin:0;padding:0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;background-color:#f5f5f5">
  <div style="max-width:600px;margin:0 auto;padding:20px">
    <div style="background:linear-gradient(135deg,#667eea 0%,#764ba2 100%);padding:30px;border-radius:12px 12px 0 0;text-align:center">
      <h1 style="color:white;margin:0;font-size:24px">🎉 Quỹ Mới Được Tạo!</h1>
    </div>
    <div style="background:white;padding:30px;border-radius:0 0 12px 12px">
      <p style="color:#333;font-size:16px">Xin chào <strong>${member.name || 'Thành viên'}</strong>,</p>
      <p style="color:#666;line-height:1.6">Một quỹ mới đã được tạo và đang chờ đóng góp của bạn:</p>
      
      <div style="background:#f8f9fa;padding:20px;border-radius:8px;margin:20px 0;border-left:4px solid #667eea">
        <h3 style="margin:0 0 10px 0;color:#333">${fund.name}</h3>
        <p style="margin:0 0 10px 0;color:#666">${fund.description || 'Không có mô tả'}</p>
        <p style="margin:0;font-size:24px;font-weight:bold;color:#667eea">${formatCurrency(fund.amount)}</p>
      </div>
      
      <p style="color:#666;line-height:1.6">Vui lòng truy cập MiraiPay để đóng góp quỹ.</p>
      
      <p style="color:#999;font-size:12px;margin-top:30px">
        Email này được gửi tự động. Vui lòng không trả lời.
      </p>
    </div>
  </div>
</body>
</html>`;

        try {
          await client.send({
            from: smtpUser,
            to: member.email,
            subject: `[MiraiPay] Quỹ mới: ${fund.name}`,
            html: emailHtml,
          });
          emailsSent++;
          console.log(`Email sent to: ${member.email}`);
        } catch (emailError) {
          console.error(`Failed to send email to ${member.email}:`, emailError);
        }
      }
    } else if (type === 'payment_success') {
      if (!recipientEmail) {
        throw new Error('Recipient email is required for payment success notification');
      }

      const emailHtml = `
<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
</head>
<body style="margin:0;padding:0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;background-color:#f5f5f5">
  <div style="max-width:600px;margin:0 auto;padding:20px">
    <div style="background:linear-gradient(135deg,#10b981 0%,#059669 100%);padding:30px;border-radius:12px 12px 0 0;text-align:center">
      <h1 style="color:white;margin:0;font-size:24px">✅ Thanh Toán Thành Công!</h1>
    </div>
    <div style="background:white;padding:30px;border-radius:0 0 12px 12px">
      <p style="color:#333;font-size:16px">Xin chào <strong>${recipientName || 'Thành viên'}</strong>,</p>
      <p style="color:#666;line-height:1.6">Chúng tôi xác nhận bạn đã đóng góp thành công cho quỹ:</p>
      
      <div style="background:#f8f9fa;padding:20px;border-radius:8px;margin:20px 0;border-left:4px solid #10b981">
        <h3 style="margin:0 0 10px 0;color:#333">${fund.name}</h3>
        <p style="margin:0 0 5px 0;color:#666">Số tiền đã đóng:</p>
        <p style="margin:0;font-size:28px;font-weight:bold;color:#10b981">${formatCurrency(paymentAmount || fund.amount)}</p>
      </div>
      
      <p style="color:#666;line-height:1.6">Cảm ơn bạn đã đóng góp cho câu lạc bộ!</p>
      
      <p style="color:#999;font-size:12px;margin-top:30px">
        Email này được gửi tự động. Vui lòng không trả lời.
      </p>
    </div>
  </div>
</body>
</html>`;

      await client.send({
        from: smtpUser,
        to: recipientEmail,
        subject: `[MiraiPay] Xác nhận đóng góp quỹ: ${fund.name}`,
        html: emailHtml,
      });
      emailsSent = 1;
      console.log(`Payment success email sent to: ${recipientEmail}`);
    } else if (type === 'payment_reminder') {
      // Get all members who haven't paid this fund
      const { data: allMembers, error: membersError } = await supabaseAdmin
        .from('members')
        .select('email, name');

      if (membersError) {
        console.error('Error fetching members:', membersError);
        throw new Error('Failed to fetch members');
      }

      // Get all profiles to map emails to user IDs
      const { data: profiles, error: profilesError } = await supabaseAdmin
        .from('profiles')
        .select('id, email');

      if (profilesError) {
        console.error('Error fetching profiles:', profilesError);
        throw new Error('Failed to fetch profiles');
      }

      // Get completed payments for this fund
      const { data: payments, error: paymentsError } = await supabaseAdmin
        .from('fund_payments')
        .select('user_id')
        .eq('fund_id', fundId)
        .eq('status', 'completed');

      if (paymentsError) {
        console.error('Error fetching payments:', paymentsError);
        throw new Error('Failed to fetch payments');
      }

      const paidUserIds = new Set((payments || []).map(p => p.user_id));
      const emailToUserId = new Map((profiles || []).map(p => [p.email, p.id]));

      console.log(`Found ${paidUserIds.size} users who have paid`);

      for (const member of allMembers || []) {
        if (!member.email) continue;

        const userId = emailToUserId.get(member.email);
        if (userId && paidUserIds.has(userId)) {
          console.log(`Skipping ${member.email} - already paid`);
          continue;
        }

        const emailHtml = `
<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
</head>
<body style="margin:0;padding:0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;background-color:#f5f5f5">
  <div style="max-width:600px;margin:0 auto;padding:20px">
    <div style="background:linear-gradient(135deg,#f59e0b 0%,#d97706 100%);padding:30px;border-radius:12px 12px 0 0;text-align:center">
      <h1 style="color:white;margin:0;font-size:24px">⏰ Nhắc Nhở Nộp Quỹ</h1>
    </div>
    <div style="background:white;padding:30px;border-radius:0 0 12px 12px">
      <p style="color:#333;font-size:16px">Xin chào <strong>${member.name || 'Thành viên'}</strong>,</p>
      <p style="color:#666;line-height:1.6">Đây là lời nhắc nhở bạn chưa đóng góp cho quỹ sau:</p>
      
      <div style="background:#fef3c7;padding:20px;border-radius:8px;margin:20px 0;border-left:4px solid #f59e0b">
        <h3 style="margin:0 0 10px 0;color:#333">${fund.name}</h3>
        <p style="margin:0 0 10px 0;color:#666">${fund.description || 'Không có mô tả'}</p>
        <p style="margin:0;font-size:24px;font-weight:bold;color:#f59e0b">${formatCurrency(fund.amount)}</p>
      </div>
      
      <p style="color:#666;line-height:1.6">Vui lòng truy cập MiraiPay để đóng góp quỹ sớm nhất có thể.</p>
      
      <p style="color:#999;font-size:12px;margin-top:30px">
        Email này được gửi tự động. Vui lòng không trả lời.
      </p>
    </div>
  </div>
</body>
</html>`;

        try {
          await client.send({
            from: smtpUser,
            to: member.email,
            subject: `[MiraiPay] Nhắc nhở nộp quỹ: ${fund.name}`,
            html: emailHtml,
          });
          emailsSent++;
          console.log(`Reminder email sent to: ${member.email}`);
        } catch (emailError) {
          console.error(`Failed to send reminder to ${member.email}:`, emailError);
        }
      }

      // Update last_reminder_sent_at
      await supabaseAdmin
        .from('club_funds')
        .update({ last_reminder_sent_at: new Date().toISOString() })
        .eq('id', fundId);
    }

    await client.close();

    return new Response(
      JSON.stringify({ 
        success: true, 
        message: `${emailsSent} email(s) sent successfully`,
        emailsSent
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('Error in send-fund-email function:', error);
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
