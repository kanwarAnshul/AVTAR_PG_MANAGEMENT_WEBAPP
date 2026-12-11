# Supabase Edge Functions

## `notify-owner-email`

Emails the signed-in owner about key owner-portal actions (new warden,
property/room changes, notice publishing, approvals/rejections, billing, etc.).
The app already writes an in-app notification and an `audit_events` row; this
function (or the free Vercel API route `/api/notify-owner-email`) adds the real
email.

### Recommended (Zero-CLI, Free on Vercel)

The app automatically calls `/api/notify-owner-email` (deployed with the web
app on Vercel). Set any **one** free provider key in Vercel Project Settings →
Environment Variables:

- **Brevo (300 emails/day free, works with Gmail without custom domain):**
  `BREVO_API_KEY=xkeysib-xxxxxxxx`
  `OWNER_EMAIL_FROM="AVTAR PG <your-gmail@gmail.com>"`
- **Resend (3,000 emails/month free):**
  `RESEND_API_KEY=re_xxxxxxxx`
  `OWNER_EMAIL_FROM="AVTAR PG <onboarding@resend.dev>"`
- **Mailjet (200 emails/day free):**
  `MAILJET_API_KEY=...` and `MAILJET_API_SECRET=...`

### Alternative: Supabase Edge Function

```bash
# Link the project (ref: nyclbmsbyrokbvgotvws)
supabase link --project-ref nyclbmsbyrokbvgotvws

# Deploy the function
supabase functions deploy notify-owner-email

# Configure a free email provider (Brevo or Resend)
supabase secrets set BREVO_API_KEY=xkeysib-xxxxxxxx
# or:
supabase secrets set RESEND_API_KEY=re_xxxxxxxx
```

Until `RESEND_API_KEY` is set, the function returns
`{ "sent": false, "reason": "email_not_configured" }` and the app stays silent.

The recipient is always resolved from the caller's verified JWT, so the
function cannot be used to send mail to arbitrary addresses.
