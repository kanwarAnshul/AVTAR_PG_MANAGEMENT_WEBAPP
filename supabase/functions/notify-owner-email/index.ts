// Supabase Edge Function: notify-owner-email
//
// Sends an email to the signed-in owner whenever they perform a key action in
// the owner portal (adding a warden, creating a property/room, publishing a
// notice, etc.). The client calls this function best-effort via
//   supabase.functions.invoke('notify-owner-email', { body: { ... } })
// so the originating action never fails if mail is unavailable.
//
// Deploy:
//   supabase functions deploy notify-owner-email
//   supabase secrets set RESEND_API_KEY=re_xxx
// Optional:
//   supabase secrets set OWNER_EMAIL_FROM="AVTAR PG <alerts@yourdomain.com>"
//
// Security: the recipient is derived from the caller's verified JWT, never from
// the request body, so an authenticated user can only email themselves.

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const json = (status: number, body: Record<string, unknown>) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json(405, { error: 'Method not allowed' });

  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY');
  const brevoKey = Deno.env.get('BREVO_API_KEY');
  const resendKey = Deno.env.get('RESEND_API_KEY');
  const from = Deno.env.get('OWNER_EMAIL_FROM') ?? 'AVTAR PG <onboarding@resend.dev>';

  if (!supabaseUrl || !anonKey) return json(500, { error: 'Supabase env missing' });

  const authHeader = req.headers.get('Authorization') ?? '';
  const token = authHeader.replace(/^Bearer\s+/i, '');
  if (!token) return json(401, { error: 'Missing authorization' });

  // Verify the caller and resolve their own email. The body's `to` is ignored
  // on purpose so this can never be used as an open relay.
  const supabase = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: `Bearer ${token}` } },
  });
  const { data: userData, error: userError } = await supabase.auth.getUser(token);
  const ownerEmail = userData?.user?.email;
  if (userError || !ownerEmail) return json(401, { error: 'Invalid session' });

  let payload: { subject?: string; text?: string; action?: string } = {};
  try {
    payload = await req.json();
  } catch {
    return json(400, { error: 'Invalid JSON body' });
  }

  const subject = (payload.subject ?? 'AVTAR PG owner activity').slice(0, 200);
  const text = (payload.text ?? '').slice(0, 5000);

  if (brevoKey) {
    const senderMatch = from.match(/^\s*"?([^"<]+?)"?\s*<([^>]+)>\s*$/);
    const sender = senderMatch
      ? { name: senderMatch[1].trim(), email: senderMatch[2].trim() }
      : { name: 'AVTAR PG Manager', email: ownerEmail };
    const brevoRes = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: {
        'api-key': brevoKey,
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({
        sender,
        to: [{ email: ownerEmail }],
        subject: `AVTAR PG — ${subject}`,
        textContent: `${text}\n\n— AVTAR PG Manager`,
      }),
    });
    if (!brevoRes.ok) {
      const detail = await brevoRes.text().catch(() => '');
      console.warn('[notify-owner-email] Brevo error', brevoRes.status, detail);
      return json(502, { sent: false, error: 'Email provider rejected the request' });
    }
    return json(200, { sent: true, provider: 'brevo' });
  }

  if (!resendKey) {
    // Not configured yet: report success so the client stays silent, but make
    // the misconfiguration visible in the function logs.
    console.warn('[notify-owner-email] Neither BREVO_API_KEY nor RESEND_API_KEY is set — skipping send');
    return json(200, { sent: false, reason: 'email_not_configured' });
  }

  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${resendKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from,
      to: [ownerEmail],
      subject: `AVTAR PG — ${subject}`,
      text: `${text}\n\n— AVTAR PG Manager`,
    }),
  });

  if (!res.ok) {
    const detail = await res.text().catch(() => '');
    console.warn('[notify-owner-email] provider error', res.status, detail);
    return json(502, { sent: false, error: 'Email provider rejected the request' });
  }

  return json(200, { sent: true });
});
