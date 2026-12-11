# Supabase Edge Functions

## `notify-owner-email`

Emails the signed-in owner about key owner-portal actions (new warden,
property/room changes, notice publishing). The app already writes an in-app
notification and an `audit_events` row; this function adds the real email.

The client calls it best-effort, so the action succeeds even when the function
is not deployed or no mail provider is configured.

### One-time setup

```bash
# Link the project (ref: nyclbmsbyrokbvgotvws)
supabase link --project-ref nyclbmsbyrokbvgotvws

# Deploy the function
supabase functions deploy notify-owner-email

# Configure an email provider (Resend)
supabase secrets set RESEND_API_KEY=re_xxxxxxxx
# Optional: a verified sender on your domain
supabase secrets set OWNER_EMAIL_FROM="AVTAR PG <alerts@yourdomain.com>"
```

Until `RESEND_API_KEY` is set, the function returns
`{ "sent": false, "reason": "email_not_configured" }` and the app stays silent.

The recipient is always resolved from the caller's verified JWT, so the
function cannot be used to send mail to arbitrary addresses.
