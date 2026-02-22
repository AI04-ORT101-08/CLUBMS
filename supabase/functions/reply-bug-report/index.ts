import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { SMTPClient } from "https://deno.land/x/denomailer@1.6.0/mod.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { reportId, replyContent } = await req.json();

    if (!reportId || !replyContent?.trim()) {
      return new Response(JSON.stringify({ error: 'Missing reportId or replyContent' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    );

    // Get the bug report
    const { data: report, error: fetchError } = await supabase
      .from('bug_reports')
      .select('*')
      .eq('id', reportId)
      .single();

    if (fetchError || !report) {
      return new Response(JSON.stringify({ error: 'Bug report not found' }), {
        status: 404,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Send email
    const smtpUser = Deno.env.get('SMTP_USER');
    const smtpPass = Deno.env.get('SMTP_PASS');

    if (!smtpUser || !smtpPass) {
      return new Response(JSON.stringify({ error: 'Email not configured' }), {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const subject = `Phản hồi lỗi ${report.report_code}`;

    const htmlBody = `
      <div style="font-family: 'Segoe UI', Arial, sans-serif; max-width: 600px; margin: 0 auto; background: #1a1a2e; color: #ffffff; border-radius: 12px; overflow: hidden;">
        <div style="background: linear-gradient(135deg, #e94560, #c23152); padding: 24px 32px;">
          <h1 style="margin: 0; font-size: 20px; color: #ffffff;">🐛 Phản hồi báo cáo lỗi</h1>
          <p style="margin: 8px 0 0; font-size: 14px; color: rgba(255,255,255,0.8);">Mã lỗi: <strong>${report.report_code}</strong></p>
        </div>
        <div style="padding: 32px;">
          <p style="margin: 0 0 8px; font-size: 14px; color: rgba(255,255,255,0.6);">Xin chào <strong style="color: #ffffff;">${report.reporter_name}</strong>,</p>
          <p style="margin: 0 0 24px; font-size: 14px; color: rgba(255,255,255,0.6);">Cảm ơn bạn đã gửi báo cáo lỗi. Dưới đây là phản hồi từ đội ngũ xử lý:</p>
          
          <div style="background: rgba(255,255,255,0.05); border: 1px solid rgba(255,255,255,0.1); border-radius: 8px; padding: 20px; margin-bottom: 24px;">
            <p style="margin: 0; font-size: 14px; color: #ffffff; white-space: pre-wrap; line-height: 1.6;">${replyContent.trim().replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/\n/g, '<br>')}</p>
          </div>

          <div style="background: rgba(255,255,255,0.05); border-radius: 8px; padding: 16px; margin-bottom: 24px;">
            <p style="margin: 0 0 8px; font-size: 12px; color: rgba(255,255,255,0.4);">Nội dung lỗi bạn đã báo cáo:</p>
            <p style="margin: 0; font-size: 13px; color: rgba(255,255,255,0.7);">${report.error_content.replace(/</g, '&lt;').replace(/>/g, '&gt;')}</p>
          </div>

          <p style="margin: 0; font-size: 13px; color: rgba(255,255,255,0.4);">
            Trân trọng,<br>Đội ngũ MyMirai
          </p>
        </div>
      </div>
    `;

    const client = new SMTPClient({
      connection: {
        hostname: "smtp.gmail.com",
        port: 465,
        tls: true,
        auth: { username: smtpUser, password: smtpPass },
      },
    });

    await client.send({
      from: smtpUser,
      to: report.reporter_email,
      subject,
      content: "auto",
      html: htmlBody,
    });

    await client.close();

    return new Response(JSON.stringify({ success: true }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (err) {
    console.error('Reply bug report error:', err);
    return new Response(JSON.stringify({ error: err.message || 'Internal error' }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
