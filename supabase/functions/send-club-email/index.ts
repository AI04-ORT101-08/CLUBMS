import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import nodemailer from "npm:nodemailer@6.9.14";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

interface SendClubEmailRequest {
  subject: string;
  htmlBody: string;
  recipientEmails: string[];
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    // Verify admin
    const authHeader = req.headers.get('Authorization');
    const supabaseAdmin = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    );

    if (authHeader) {
      const token = authHeader.replace('Bearer ', '');
      const { data: { user }, error: authError } = await supabaseAdmin.auth.getUser(token);
      if (authError || !user) {
        return new Response(JSON.stringify({ error: 'Unauthorized' }), {
          status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        });
      }
      // Check admin role
      const { data: roles } = await supabaseAdmin
        .from('user_roles')
        .select('role')
        .eq('user_id', user.id);
      const isAdmin = roles?.some(r => r.role === 'admin' || r.role === 'superadmin');
      if (!isAdmin) {
        return new Response(JSON.stringify({ error: 'Permission denied' }), {
          status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        });
      }
    } else {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    const { subject, htmlBody, recipientEmails }: SendClubEmailRequest = await req.json();

    if (!subject || !htmlBody || !recipientEmails?.length) {
      return new Response(JSON.stringify({ error: 'Missing required fields' }), {
        status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    if (recipientEmails.length > 200) {
      return new Response(JSON.stringify({ error: 'Maximum 200 recipients per batch' }), {
        status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    const smtpUser = Deno.env.get('SMTP_USER');
    const smtpPass = Deno.env.get('SMTP_PASS');

    if (!smtpUser || !smtpPass) {
      return new Response(JSON.stringify({ error: 'SMTP credentials not configured' }), {
        status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    const transporter = nodemailer.createTransport({
      host: "smtp.gmail.com",
      port: 465,
      secure: true,
      auth: { user: smtpUser, pass: smtpPass },
    });

    let sent = 0;
    let failed = 0;
    const errors: string[] = [];
    const plain = htmlBody.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();

    for (const email of recipientEmails) {
      try {
        await transporter.sendMail({
          from: { name: 'Mirai Japanese Club', address: smtpUser },
          to: email,
          subject,
          text: plain,
          html: htmlBody,
          textEncoding: 'base64',
        });
        sent++;
      } catch (err: any) {
        failed++;
        errors.push(`${email}: ${err.message}`);
        console.error(`Failed to send to ${email}:`, err.message);
      }
      if (recipientEmails.length > 10) {
        await new Promise(r => setTimeout(r, 200));
      }
    }

    transporter.close();

    return new Response(JSON.stringify({ sent, failed, errors: errors.slice(0, 10) }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });

  } catch (error: any) {
    console.error('send-club-email error:', error);
    return new Response(JSON.stringify({ error: error.message }), {
      status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });
  }
});