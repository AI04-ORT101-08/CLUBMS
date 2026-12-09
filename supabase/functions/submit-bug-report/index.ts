import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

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
