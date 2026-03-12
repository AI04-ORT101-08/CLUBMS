import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { SMTPClient } from "https://deno.land/x/denomailer@1.6.0/mod.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

function generateReportCode(): string {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  let code = 'BUG-';
  for (let i = 0; i < 6; i++) {
    code += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return code;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    );

    const body = await req.json();
    const { reporterName, reporterEmail, errorContent, errorExplanation, screenshotUrl } = body;

    if (!reporterName || !reporterEmail || !errorContent || !errorExplanation) {
      return new Response(JSON.stringify({ error: 'Missing required fields' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Generate unique report code
    let reportCode = generateReportCode();
    let attempts = 0;
    while (attempts < 5) {
      const { data: existing } = await supabase
        .from('bug_reports')
        .select('id')
        .eq('report_code', reportCode)
        .maybeSingle();
      if (!existing) break;
      reportCode = generateReportCode();
      attempts++;
    }

    // Insert bug report
    const { error: insertErr } = await supabase.from('bug_reports').insert({
      report_code: reportCode,
      reporter_name: reporterName,
      reporter_email: reporterEmail,
      error_content: errorContent,
      error_explanation: errorExplanation,
      screenshot_url: screenshotUrl || null,
    });

    if (insertErr) {
      console.error('Insert error:', insertErr);
      return new Response(JSON.stringify({ error: 'Failed to save report' }), {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Send confirmation email
    try {
      const smtpUser = Deno.env.get('SMTP_USER');
      const smtpPass = Deno.env.get('SMTP_PASS');

      if (smtpUser && smtpPass) {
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

        await client.send({
          from: smtpUser,
          to: reporterEmail,
          subject: `[MyMirai] Xác nhận báo cáo lỗi - ${reportCode}`,
          html: `
            <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
              <h2 style="color: #e74c3c;">🐛 Xác nhận báo cáo lỗi</h2>
              <p>Xin chào <strong>${reporterName}</strong>,</p>
              <p>Chúng tôi đã nhận được báo cáo lỗi của bạn. Dưới đây là thông tin chi tiết:</p>
              <div style="background: #f8f9fa; padding: 15px; border-radius: 8px; margin: 15px 0;">
                <p><strong>Mã yêu cầu:</strong> <span style="color: #e74c3c; font-size: 18px; font-weight: bold;">${reportCode}</span></p>
                <p><strong>Nội dung lỗi:</strong> ${errorContent}</p>
                <p><strong>Giải thích:</strong> ${errorExplanation}</p>
              </div>
              <p>Vui lòng lưu lại mã yêu cầu để theo dõi. Đội ngũ kỹ thuật sẽ xem xét và xử lý sớm nhất có thể.</p>
              <hr style="border: none; border-top: 1px solid #eee; margin: 20px 0;" />
              <p style="color: #999; font-size: 12px;">MyMirai - Hệ thống quản lý CLB</p>
            </div>
          `,
        });

        await client.close();
      }
    } catch (emailErr) {
      console.error('Email send error:', emailErr);
      // Don't fail the request if email fails
    }

    return new Response(JSON.stringify({ reportCode }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (error: unknown) {
    console.error('submit-bug-report error:', error);
    return new Response(JSON.stringify({ error: error instanceof Error ? error.message : 'Unknown error' }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
