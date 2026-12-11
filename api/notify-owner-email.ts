// Vercel Serverless Function: /api/notify-owner-email
//
// Free-tier-friendly, zero-Supabase-CLI email relay for owner activity alerts.
// Deployed automatically with the Vercel web app and callable from both web
// (`/api/notify-owner-email`) and mobile (`EXPO_PUBLIC_APP_URL/api/notify-owner-email`).
//
// Security:
//   The recipient address is NEVER taken from the request body. Instead, the
//   caller's Supabase JWT is verified against Supabase Auth (`/auth/v1/user`)
//   and the email is sent strictly to that verified user's email address.
//
// Supported free email providers (configure any ONE in Vercel Env Vars):
//   1. Brevo (300 free emails/day, no custom domain needed):
//        BREVO_API_KEY=xkeysib-...
//        OWNER_EMAIL_FROM="AVTAR PG <your-gmail@gmail.com>"
//   2. Resend (3,000 free emails/month):
//        RESEND_API_KEY=re_...
//        OWNER_EMAIL_FROM="AVTAR PG <onboarding@resend.dev>"
//   3. Mailjet (200 free emails/day):
//        MAILJET_API_KEY=...
//        MAILJET_API_SECRET=...
//        OWNER_EMAIL_FROM="AVTAR PG <your-email@example.com>"

type RequestLike = {
  method?: string;
  headers: Record<string, string | string[] | undefined>;
  body?: unknown;
};

type ResponseLike = {
  status: (code: number) => ResponseLike;
  setHeader: (name: string, value: string) => void;
  json: (body: Record<string, unknown>) => void;
  end: (body?: string) => void;
};

const SUPABASE_URL = (
  process.env.EXPO_PUBLIC_SUPABASE_URL ||
  process.env.SUPABASE_URL ||
  ''
).replace(/\/+$/, '');

const SUPABASE_ANON_KEY =
  process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ||
  process.env.SUPABASE_ANON_KEY ||
  '';

const parseFromHeader = (raw: string): { name: string; email: string } => {
  const match = raw.match(/^\s*"?([^"<]+?)"?\s*<([^>]+)>\s*$/);
  if (match) return { name: match[1].trim(), email: match[2].trim() };
  return { name: 'AVTAR PG Manager', email: raw.trim() };
};

const getHeader = (
  headers: Record<string, string | string[] | undefined>,
  key: string
): string => {
  const direct = headers[key] ?? headers[key.toLowerCase()];
  if (Array.isArray(direct)) return direct[0] ?? '';
  return direct ?? '';
};

export default async function handler(req: RequestLike, res: ResponseLike) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader(
    'Access-Control-Allow-Headers',
    'authorization, x-client-info, apikey, content-type'
  );
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');

  if (req.method === 'OPTIONS') {
    res.status(200).end('ok');
    return;
  }

  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
    res.status(200).json({ sent: false, reason: 'supabase_env_missing' });
    return;
  }

  const authHeader = getHeader(req.headers, 'authorization');
  const token = authHeader.replace(/^Bearer\s+/i, '').trim();
  if (!token) {
    res.status(401).json({ error: 'Missing authorization' });
    return;
  }

  // Verify JWT directly with Supabase Auth so only the authenticated owner can
  // trigger an email to their own verified address.
  let ownerEmail = '';
  try {
    const userRes = await fetch(`${SUPABASE_URL}/auth/v1/user`, {
      headers: {
        Authorization: `Bearer ${token}`,
        apikey: SUPABASE_ANON_KEY,
      },
    });
    if (!userRes.ok) {
      res.status(401).json({ error: 'Invalid session' });
      return;
    }
    const userJson = (await userRes.json()) as { email?: string };
    ownerEmail = (userJson.email || '').trim();
    if (!ownerEmail) {
      res.status(401).json({ error: 'User email not found' });
      return;
    }
  } catch {
    res.status(502).json({ sent: false, reason: 'auth_verification_failed' });
    return;
  }

  let payload: { subject?: string; text?: string; action?: string } = {};
  try {
    payload =
      typeof req.body === 'string'
        ? JSON.parse(req.body)
        : ((req.body as Record<string, unknown>) ?? {});
  } catch {
    res.status(400).json({ error: 'Invalid JSON body' });
    return;
  }

  const subject = `AVTAR PG — ${String(payload.subject ?? 'Owner activity').slice(0, 200)}`;
  const text = `${String(payload.text ?? '').slice(0, 5000)}\n\n— AVTAR PG Manager`;

  const brevoKey = process.env.BREVO_API_KEY?.trim();
  const resendKey = process.env.RESEND_API_KEY?.trim();
  const mailjetKey = process.env.MAILJET_API_KEY?.trim();
  const mailjetSecret = process.env.MAILJET_API_SECRET?.trim();
  const fromRaw =
    process.env.OWNER_EMAIL_FROM?.trim() || `AVTAR PG <${ownerEmail}>`;
  const fromParsed = parseFromHeader(fromRaw);

  if (brevoKey) {
    const r = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: {
        'api-key': brevoKey,
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({
        sender: { name: fromParsed.name, email: fromParsed.email },
        to: [{ email: ownerEmail }],
        subject,
        textContent: text,
      }),
    });
    if (!r.ok) {
      res.status(502).json({ sent: false, provider: 'brevo', error: 'Provider rejected request' });
      return;
    }
    res.status(200).json({ sent: true, provider: 'brevo' });
    return;
  }

  if (resendKey) {
    const resendFrom =
      process.env.OWNER_EMAIL_FROM?.trim() || 'AVTAR PG <onboarding@resend.dev>';
    const r = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${resendKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: resendFrom,
        to: [ownerEmail],
        subject,
        text,
      }),
    });
    if (!r.ok) {
      res.status(502).json({ sent: false, provider: 'resend', error: 'Provider rejected request' });
      return;
    }
    res.status(200).json({ sent: true, provider: 'resend' });
    return;
  }

  if (mailjetKey && mailjetSecret) {
    const basic = Buffer.from(`${mailjetKey}:${mailjetSecret}`).toString('base64');
    const r = await fetch('https://api.mailjet.com/v3.1/send', {
      method: 'POST',
      headers: {
        Authorization: `Basic ${basic}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        Messages: [
          {
            From: { Email: fromParsed.email, Name: fromParsed.name },
            To: [{ Email: ownerEmail }],
            Subject: subject,
            TextPart: text,
          },
        ],
      }),
    });
    if (!r.ok) {
      res.status(502).json({ sent: false, provider: 'mailjet', error: 'Provider rejected request' });
      return;
    }
    res.status(200).json({ sent: true, provider: 'mailjet' });
    return;
  }

  // No server mail provider key set yet — in-app notification & audit event
  // already succeeded, so return 200 silently.
  res.status(200).json({ sent: false, reason: 'email_not_configured' });
}

