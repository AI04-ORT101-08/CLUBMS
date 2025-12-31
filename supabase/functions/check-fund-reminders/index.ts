import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    console.log('Checking for funds that need reminders...');

    const supabaseAdmin = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    );

    // Get all active funds with reminders enabled
    const { data: funds, error: fundsError } = await supabaseAdmin
      .from('club_funds')
      .select('*')
      .eq('is_active', true)
      .eq('send_payment_reminders', true);

    if (fundsError) {
      console.error('Error fetching funds:', fundsError);
      throw new Error('Failed to fetch funds');
    }

    console.log(`Found ${funds?.length || 0} funds with reminders enabled`);

    const now = new Date();
    const threeDaysMs = 3 * 24 * 60 * 60 * 1000; // 3 days in milliseconds
    let remindersTriggered = 0;

    for (const fund of funds || []) {
      const createdAt = new Date(fund.created_at);
      const lastReminderAt = fund.last_reminder_sent_at ? new Date(fund.last_reminder_sent_at) : null;
      
      // Check if 3 days have passed since creation
      const daysSinceCreation = (now.getTime() - createdAt.getTime()) / (24 * 60 * 60 * 1000);
      
      if (daysSinceCreation < 3) {
        console.log(`Fund ${fund.name}: Only ${daysSinceCreation.toFixed(1)} days since creation, skipping`);
        continue;
      }

      // Check if 3 days have passed since last reminder (or never sent)
      const shouldSendReminder = !lastReminderAt || 
        (now.getTime() - lastReminderAt.getTime()) >= threeDaysMs;

      if (!shouldSendReminder) {
        const daysSinceLastReminder = (now.getTime() - lastReminderAt!.getTime()) / (24 * 60 * 60 * 1000);
        console.log(`Fund ${fund.name}: Only ${daysSinceLastReminder.toFixed(1)} days since last reminder, skipping`);
        continue;
      }

      console.log(`Triggering reminder for fund: ${fund.name}`);

      // Call the send-fund-email function to send reminders
      const { error: invokeError } = await supabaseAdmin.functions.invoke('send-fund-email', {
        body: {
          type: 'payment_reminder',
          fundId: fund.id
        }
      });

      if (invokeError) {
        console.error(`Error sending reminders for fund ${fund.name}:`, invokeError);
      } else {
        remindersTriggered++;
        console.log(`Reminders sent for fund: ${fund.name}`);
      }
    }

    return new Response(
      JSON.stringify({ 
        success: true, 
        message: `Checked ${funds?.length || 0} funds, triggered ${remindersTriggered} reminder(s)`,
        fundsChecked: funds?.length || 0,
        remindersTriggered
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('Error in check-fund-reminders function:', error);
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
