import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { SMTPClient } from "https://deno.land/x/denomailer@1.6.0/mod.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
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

    const smtpUser = Deno.env.get('SMTP_USER');
    const smtpPass = Deno.env.get('SMTP_PASS');

    if (!smtpUser || !smtpPass) {
      return new Response(JSON.stringify({ error: 'Email not configured' }), {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const escHtml = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    const replyHtml = escHtml(replyContent.trim()).replace(/\n/g, '<br>');
    const reporterName = escHtml(report.reporter_name);
    const reportCode = escHtml(report.report_code);

    const subject = `Phản hồi lỗi ${report.report_code}`;

    const htmlBody = `
      <div style="font-family: 'Segoe UI', Arial, sans-serif; max-width: 600px; margin: 0 auto; background: #1a1a2e; color: #ffffff; border-radius: 12px; overflow: hidden;">
        <div style="background: linear-gradient(135deg, #e94560, #c23152); padding: 24px 32px;">
          <h1 style="margin: 0; font-size: 20px; color: #ffffff;">🐛 Phản hồi báo cáo lỗi</h1>
          <p style="margin: 8px 0 0; font-size: 14px; color: rgba(255,255,255,0.8);">Mã lỗi: <strong>${reportCode}</strong></p>
        </div>
        <div style="padding: 32px;">
          <p style="margin: 0 0 16px; font-size: 14px; color: rgba(255,255,255,0.9);">Xin chào <strong style="color: #ffffff;">${reporterName}</strong>,</p>
          <p style="margin: 0 0 24px; font-size: 14px; color: rgba(255,255,255,0.8);">Dưới đây là phản hồi của chuyên viên kĩ thuật về yêu cầu <strong style="color: #e94560;">${reportCode}</strong> của bạn:</p>
          
          <div style="background: rgba(255,255,255,0.05); border: 1px solid rgba(255,255,255,0.1); border-radius: 8px; padding: 20px; margin-bottom: 24px;">
            <p style="margin: 0; font-size: 14px; color: #ffffff; line-height: 1.6;">${replyHtml}</p>
          </div>

          <p style="margin: 0 0 24px; font-size: 14px; color: rgba(255,255,255,0.7);">Nếu có thắc mắc gì vui lòng phản hồi email này.</p>

          <hr style="border: none; border-top: 1px solid rgba(255,255,255,0.1); margin: 24px 0;" />

          <p style="margin: 0; font-size: 13px; color: rgba(255,255,255,0.5); text-align: center;">
            <strong style="color: rgba(255,255,255,0.7);">MyMirai</strong> — Hệ thống quản lý câu lạc bộ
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
