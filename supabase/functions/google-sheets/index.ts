import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

interface ServiceAccountCredentials {
  client_email: string;
  private_key: string;
  token_uri: string;
}

async function getAccessToken(credentials: ServiceAccountCredentials): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  const header = { alg: "RS256", typ: "JWT" };
  const payload = {
    iss: credentials.client_email,
    scope: "https://www.googleapis.com/auth/spreadsheets",
    aud: credentials.token_uri,
    iat: now,
    exp: now + 3600,
  };

  const encoder = new TextEncoder();
  const headerB64 = btoa(JSON.stringify(header)).replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');
  const payloadB64 = btoa(JSON.stringify(payload)).replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');
  const unsignedToken = `${headerB64}.${payloadB64}`;

  // Import the private key
  const pemContents = credentials.private_key
    .replace(/-----BEGIN PRIVATE KEY-----/, '')
    .replace(/-----END PRIVATE KEY-----/, '')
    .replace(/\n/g, '');
  
  const binaryKey = Uint8Array.from(atob(pemContents), c => c.charCodeAt(0));
  
  const cryptoKey = await crypto.subtle.importKey(
    "pkcs8",
    binaryKey,
    { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
    false,
    ["sign"]
  );

  const signature = await crypto.subtle.sign(
    "RSASSA-PKCS1-v1_5",
    cryptoKey,
    encoder.encode(unsignedToken)
  );

  const signatureB64 = btoa(String.fromCharCode(...new Uint8Array(signature)))
    .replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');

  const jwt = `${unsignedToken}.${signatureB64}`;

  // Exchange JWT for access token
  const tokenResponse = await fetch(credentials.token_uri, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: `grant_type=urn:ietf:params:oauth:grant-type:jwt-bearer&assertion=${jwt}`,
  });

  const tokenData = await tokenResponse.json();
  if (!tokenData.access_token) {
    throw new Error(`Failed to get access token: ${JSON.stringify(tokenData)}`);
  }

  return tokenData.access_token;
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const credentialsJson = Deno.env.get('GOOGLE_SERVICE_ACCOUNT_JSON');
    if (!credentialsJson) {
      throw new Error('GOOGLE_SERVICE_ACCOUNT_JSON is not configured');
    }

    const credentials: ServiceAccountCredentials = JSON.parse(credentialsJson);
    const accessToken = await getAccessToken(credentials);

    const { action, sheetId, range, values } = await req.json();
    console.log(`Action: ${action}, SheetId: ${sheetId}`);

    const baseUrl = `https://sheets.googleapis.com/v4/spreadsheets/${sheetId}`;

    if (action === 'getServiceEmail') {
      return new Response(JSON.stringify({ 
        success: true, 
        email: credentials.client_email 
      }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    if (action === 'getMetadata') {
      const response = await fetch(baseUrl, {
        headers: { Authorization: `Bearer ${accessToken}` },
      });

      if (!response.ok) {
        const error = await response.text();
        console.error('Google API Error:', error);
        if (response.status === 403) {
          return new Response(JSON.stringify({ 
            success: false, 
            error: 'permission_denied',
            message: `Bạn cần share sheet này cho email: ${credentials.client_email} với quyền Editor`
          }), {
            status: 403,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          });
        }
        throw new Error(`Failed to get sheet metadata: ${error}`);
      }

      const data = await response.json();
      return new Response(JSON.stringify({ 
        success: true, 
        title: data.properties?.title,
        sheets: data.sheets?.map((s: any) => ({
          sheetId: s.properties?.sheetId,
          title: s.properties?.title,
          rowCount: s.properties?.gridProperties?.rowCount,
          columnCount: s.properties?.gridProperties?.columnCount,
        }))
      }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    if (action === 'read') {
      const rangeParam = range || 'A:ZZ';
      const url = `${baseUrl}/values/${encodeURIComponent(rangeParam)}`;
      
      const response = await fetch(url, {
        headers: { Authorization: `Bearer ${accessToken}` },
      });

      if (!response.ok) {
        const error = await response.text();
        console.error('Google API Error:', error);
        throw new Error(`Failed to read sheet: ${error}`);
      }

      const data = await response.json();
      return new Response(JSON.stringify({ 
        success: true, 
        values: data.values || [],
        range: data.range
      }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    if (action === 'update') {
      if (!range || !values) {
        throw new Error('Range and values are required for update');
      }

      const url = `${baseUrl}/values/${encodeURIComponent(range)}?valueInputOption=USER_ENTERED`;
      
      const response = await fetch(url, {
        method: 'PUT',
        headers: { 
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ values }),
      });

      if (!response.ok) {
        const error = await response.text();
        console.error('Google API Error:', error);
        throw new Error(`Failed to update sheet: ${error}`);
      }

      const data = await response.json();
      return new Response(JSON.stringify({ 
        success: true, 
        updatedCells: data.updatedCells,
        updatedRange: data.updatedRange
      }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    if (action === 'append') {
      if (!range || !values) {
        throw new Error('Range and values are required for append');
      }

      const url = `${baseUrl}/values/${encodeURIComponent(range)}:append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS`;
      
      const response = await fetch(url, {
        method: 'POST',
        headers: { 
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ values }),
      });

      if (!response.ok) {
        const error = await response.text();
        console.error('Google API Error:', error);
        throw new Error(`Failed to append to sheet: ${error}`);
      }

      const data = await response.json();
      return new Response(JSON.stringify({ 
        success: true, 
        updatedRange: data.updates?.updatedRange
      }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    if (action === 'addSheet') {
      // The new tab title is passed via the `range` field from the client
      const sheetTitle = range as string;
      if (!sheetTitle) {
        throw new Error('Sheet title (range) is required for addSheet');
      }
      const url = `${baseUrl}:batchUpdate`;
      const response = await fetch(url, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          requests: [{ addSheet: { properties: { title: sheetTitle } } }],
        }),
      });

      if (!response.ok) {
        const error = await response.text();
        console.error('Google API Error:', error);
        // Tab có thể đã tồn tại — coi như thành công
        if (error.includes('already exists')) {
          return new Response(JSON.stringify({ success: true, alreadyExists: true }), {
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          });
        }
        throw new Error(`Failed to add sheet tab: ${error}`);
      }

      const data = await response.json();
      return new Response(JSON.stringify({ success: true, reply: data.replies?.[0] }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    if (action === 'clear') {
      if (!range) {
        throw new Error('Range is required for clear');
      }
      const url = `${baseUrl}/values/${encodeURIComponent(range)}:clear`;
      const response = await fetch(url, {
        method: 'POST',
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      if (!response.ok) {
        const error = await response.text();
        console.error('Google API Error:', error);
        throw new Error(`Failed to clear range: ${error}`);
      }
      return new Response(JSON.stringify({ success: true }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    throw new Error(`Unknown action: ${action}`);

  } catch (error: unknown) {
    console.error('Error:', error);
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    return new Response(JSON.stringify({ 
      success: false, 
      error: errorMessage 
    }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
