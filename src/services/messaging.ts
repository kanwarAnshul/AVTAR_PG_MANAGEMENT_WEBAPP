import { Linking, Platform } from 'react-native';
import { supabase, isSupabaseConfigured } from '../lib/supabase';
import { friendlyDbError, DUE_REMINDER_LEAD_DAYS } from '../utils/helpers';
import type { NotificationType } from '../types';

/**
 * Unified notification + email messaging service.
 *
 * • Push: inserts into the `notifications` table (realtime + badge) and the
 *   same row is picked up by Expo push when push_tokens are registered.
 * • Email: opens the device mailer with a pre-filled invitation. Password
 *   recovery is email-only — no SMS provider is used anywhere in the app.
 * • Due reminders: scans invoices due within 5 days and notifies tenants.
 */

export interface SendNotificationInput {
  userId: string;
  type?: NotificationType;
  title: string;
  body: string;
  data?: Record<string, unknown>;
}

export const sendNotification = async (input: SendNotificationInput): Promise<boolean> => {
  if (!isSupabaseConfigured) {
    console.warn('[messaging] Supabase not configured — notification NOT sent (no dummy data):', input.title, input.body);
    return false;
  }
  try {
    const { error } = await supabase.from('notifications').insert({
      user_id: input.userId,
      type: input.type ?? 'notice',
      title: input.title,
      body: input.body,
      data: input.data ?? {},
      is_read: false,
    });
    if (error) {
      console.warn('[messaging] notification insert failed:', friendlyDbError(error));
      return false;
    }
    return true;
  } catch (e) {
    console.warn('[messaging] notification error:', friendlyDbError(e));
    return false;
  }
};

export const sendToMany = async (userIds: string[], input: Omit<SendNotificationInput, 'userId'>): Promise<number> => {
  let sent = 0;
  for (const userId of userIds) {
    const ok = await sendNotification({ ...input, userId });
    if (ok) sent += 1;
  }
  return sent;
};

// ── Due reminders (5-day lead) ────────────────────────────────
export const sendDueReminders = async (propertyId?: string, now: Date = new Date()): Promise<number> => {
  if (!isSupabaseConfigured) return 0;
  try {
    const horizon = new Date(now.getTime() + DUE_REMINDER_LEAD_DAYS * 24 * 60 * 60 * 1000)
      .toISOString()
      .split('T')[0];
    const today = now.toISOString().split('T')[0];

    let query = supabase
      .from('invoices')
      .select('id, tenant_id, balance_due, due_date, tenants(user_id)')
      .in('status', ['sent', 'partial', 'overdue'])
      .lte('due_date', horizon)
      .gte('due_date', today);
    if (propertyId) query = query.eq('property_id', propertyId);

    const { data, error } = await query;
    if (error || !data) return 0;

    let notified = 0;
    for (const inv of data as any[]) {
      const userId = inv.tenants?.user_id ?? inv.tenant?.user_id;
      if (!userId) continue;

      // Reminders run on every sign-in/foreground. Only send once per invoice.
      const { data: existing } = await supabase
        .from('notifications')
        .select('id')
        .eq('user_id', userId)
        .eq('type', 'rent_due')
        .contains('data', { invoice_id: inv.id })
        .limit(1);
      if (existing && existing.length > 0) continue;

      const ok = await sendNotification({
        userId,
        type: 'rent_due',
        title: 'Rent due soon',
        body: `Your rent of ₹${((inv.balance_due ?? 0) / 100).toFixed(0)} is due on ${inv.due_date}. Please pay before the due date.`,
        data: { invoice_id: inv.id },
      });
      if (ok) notified += 1;
    }
    return notified;
  } catch {
    return 0;
  }
};

// ── Warden invite (email only) ────────────────────────────────
export const buildInviteLink = (): string => `avtarpg://invite?policies=invite-warden`;

export const openEmailInvite = async (to: string): Promise<void> => {
  const link = buildInviteLink();
  const subject = encodeURIComponent('Invitation: AVTAR PG Warden Portal');
  const body = encodeURIComponent(
    `Hello! You have been invited as a Warden for AVTAR SINGH PG.\n\nTap this link to install the app and sign in with the credentials provided by the owner:\n${link}\n\nIf you forget your password, use "Forgot password" on the login screen — a recovery link will be emailed to you.\n\nRegards,\nAVTAR Singh PG Management`
  );
  await Linking.openURL(`mailto:${to}?subject=${subject}&body=${body}`);
};

export const sendWardenInvite = async (email: string): Promise<string> => {
  // Open the device mailer as the reliable local fallback — no SMS vendor.
  await openEmailInvite(email);
  return buildInviteLink();
};

// ── Privacy policy ────────────────────────────────────────────
export const DEFAULT_PRIVACY_POLICY = `AVTAR Singh PG — Privacy Policy (v1.0)

We collect only the data needed to run your stay: name, photo, contact, KYC documents, rent and complaint records.

• KYC documents are stored in encrypted storage with signed access links.
• PAN numbers are encrypted at rest (AES-256); only the owner can view them.
• Location and presence data are used solely for safety and operations.
• We never sell personal data. You may request export or deletion anytime via the owner office.

Contact: avtar.singh@avtarpg.com · Gurgaon, Haryana.`;

export const fetchPrivacyPolicy = async (): Promise<string> => {
  if (!isSupabaseConfigured) return DEFAULT_PRIVACY_POLICY;
  try {
    const { data } = await supabase
      .from('app_settings')
      .select('value')
      .eq('key', 'privacy_policy')
      .maybeSingle();
    return (data as any)?.value ?? DEFAULT_PRIVACY_POLICY;
  } catch {
    return DEFAULT_PRIVACY_POLICY;
  }
};

export const savePrivacyPolicy = async (text: string, updatedBy?: string): Promise<void> => {
  if (!isSupabaseConfigured) return;
  const { error } = await supabase.from('app_settings').upsert(
    { key: 'privacy_policy', value: text, updated_by: updatedBy ?? null, updated_at: new Date().toISOString() },
    { onConflict: 'key' }
  );
  if (error) throw new Error(friendlyDbError(error));
};

// ── Terms & Conditions (separate section from the privacy policy) ──
export const DEFAULT_TERMS = `AVTAR Singh PG — Terms & Conditions (v1.0)

These terms apply to every tenant staying at AVTAR Singh PG. By accepting them you agree to the following:

1. REGISTRATION — Every tenant must complete one-time registration with valid ID proof and contact details before move-in. Details must be kept up to date.

2. RENT & PAYMENTS — Rent is due on the due day shown in the app each month. Late payment may attract a fine. Payments are recorded in the app; ask the office for a receipt.

3. DEPOSIT — A security deposit is collected at move-in and adjusted against damages, unpaid dues or missing items at checkout.

4. CONDUCT — No loud music after 10 PM, no smoking or alcohol inside rooms, and no guests overnight without prior permission from the warden.

5. ROOM & BED — The allotted room and bed may not be changed or shared without written approval from the owner.

6. DOCUMENTS — KYC documents uploaded in the app are used only for verification. They are deleted when your tenancy is completed at checkout.

7. CHECKOUT — Checkout requires submitting a request in the app with date, time and feedback. On owner approval all your personal documents and records are permanently deleted from the app and archived as a former tenant.

8. LIABILITY — The management is not responsible for loss of personal valuables. Use the provided lockers and inform the warden of any security concern.

9. TERMINATION — The owner may ask a tenant to vacate for rule violations, with reasonable notice.

10. CHANGES — The owner may update these terms; you will be asked to accept the updated version at your next login.

Contact: avtar.singh@avtarpg.com · Gurgaon, Haryana.`;

/** Terms text. Returns '' when the owner has not published any. */
export const fetchTerms = async (): Promise<string> => {
  if (!isSupabaseConfigured) return '';
  try {
    const { data } = await supabase
      .from('app_settings')
      .select('value')
      .eq('key', 'terms_conditions')
      .maybeSingle();
    return (data as any)?.value ?? '';
  } catch {
    return '';
  }
};

export const saveTerms = async (text: string, updatedBy?: string): Promise<void> => {
  if (!isSupabaseConfigured) return;
  const { error } = await supabase.from('app_settings').upsert(
    { key: 'terms_conditions', value: text, updated_by: updatedBy ?? null, updated_at: new Date().toISOString() },
    { onConflict: 'key' }
  );
  if (error) throw new Error(friendlyDbError(error));
};

/** updated_at of the terms text — used to re-prompt after the owner edits it. */
export const fetchTermsUpdatedAt = async (): Promise<string | null> => {
  if (!isSupabaseConfigured) return null;
  try {
    const { data } = await supabase
      .from('app_settings')
      .select('updated_at')
      .eq('key', 'terms_conditions')
      .maybeSingle();
    return (data as any)?.updated_at ?? null;
  } catch {
    return null;
  }
};

/** Login gate switch. Defaults to ON when the setting is missing. */
export const fetchTermsGateEnabled = async (): Promise<boolean> => {
  if (!isSupabaseConfigured) return false;
  try {
    const { data } = await supabase
      .from('app_settings')
      .select('value')
      .eq('key', 'terms_gate_enabled')
      .maybeSingle();
    if (!data) return false;
    return (data as any).value === 'true';
  } catch {
    return false; // never block login on a network blip
  }
};

export const saveTermsGateEnabled = async (enabled: boolean, updatedBy?: string): Promise<void> => {
  if (!isSupabaseConfigured) return;
  const { error } = await supabase.from('app_settings').upsert(
    { key: 'terms_gate_enabled', value: enabled ? 'true' : 'false', updated_by: updatedBy ?? null, updated_at: new Date().toISOString() },
    { onConflict: 'key' }
  );
  if (error) throw new Error(friendlyDbError(error));
};

// ── Approval gating, PAN repair, safety, owner directory (migration 012) ──
const rpcError = (error: any): Error => {
  const code = (error as any)?.code;
  if (code === 'PGRST202') {
    return new Error(
      'This feature is not enabled on the server yet. Apply supabase/migrations/012_client_updates.sql in the Supabase SQL Editor.'
    );
  }
  return new Error(friendlyDbError(error));
};

export interface RegistrationStatusInfo {
  status: 'pending' | 'approved' | 'rejected' | 'resubmission';
  reason: string | null;
  fullName: string | null;
  propertyId: string | null;
  submittedAt: string | null;
}

export const getRegistrationStatus = async (): Promise<RegistrationStatusInfo | null> => {
  if (!isSupabaseConfigured) return null;
  const { data, error } = await supabase.rpc('get_registration_status');
  if (error) throw rpcError(error);
  const row = (Array.isArray(data) ? data[0] : data) as any;
  if (!row) return null;
  return {
    status: row.status,
    reason: row.reason ?? null,
    fullName: row.full_name ?? null,
    propertyId: row.property_id ?? null,
    submittedAt: row.submitted_at ?? null,
  };
};

export const approveRegistration = async (registrationId: string, propertyId?: string): Promise<string> => {
  const { data, error } = await supabase.rpc('approve_registration', {
    p_registration_id: registrationId,
    p_property_id: propertyId ?? null,
  });
  if (error) throw rpcError(error);
  return String(data);
};

export const rejectRegistration = async (registrationId: string, reason: string): Promise<void> => {
  const { error } = await supabase.rpc('reject_registration', {
    p_registration_id: registrationId,
    p_reason: reason,
  });
  if (error) throw rpcError(error);
};

export const resubmitRegistration = async (registrationId: string): Promise<void> => {
  const { error } = await supabase.rpc('resubmit_registration', { p_registration_id: registrationId });
  if (error) throw rpcError(error);
};

export const getPanKeyStatus = async (): Promise<{ exists: boolean; length: number }> => {
  const { data, error } = await supabase.rpc('pan_key_status');
  if (error) throw rpcError(error);
  const row = (Array.isArray(data) ? data[0] : data) as any;
  return { exists: Boolean(row?.exists), length: Number(row?.length ?? 0) };
};

export const ensurePanKey = async (): Promise<boolean> => {
  const { data, error } = await supabase.rpc('ensure_pan_key');
  if (error) throw rpcError(error);
  return Boolean(data);
};

export const markPresence = async (status: 'present' | 'absent'): Promise<string> => {
  const { data, error } = await supabase.rpc('mark_presence', { p_status: status });
  if (error) throw rpcError(error);
  return String(data);
};

export interface EmergencyAlertInput {
  alertType: string;
  description?: string;
  severity?: 'low' | 'medium' | 'high' | 'critical';
}

export const sendEmergencyAlert = async (input: EmergencyAlertInput): Promise<string> => {
  const { data, error } = await supabase.rpc('send_emergency_alert', {
    p_alert_type: input.alertType,
    p_description: input.description ?? null,
    p_severity: input.severity ?? 'high',
  });
  if (error) throw rpcError(error);
  return String(data);
};

export const resolveEmergencyAlert = async (id: string, note?: string): Promise<void> => {
  const { error } = await supabase.rpc('resolve_emergency_alert', {
    p_alert_id: id,
    p_note: note ?? null,
  });
  if (error) throw rpcError(error);
};

export interface EmergencyAlert {
  id: string;
  alert_type: string;
  severity: string;
  description: string;
  sender_name: string;
  sender_phone: string;
  room_no: string;
  bed_label: string | null;
  property_name: string;
  is_active: boolean;
  created_at: string;
  resolved_at: string | null;
  resolution_note: string | null;
  recipient_count: number;
}

export const getActiveEmergencyAlerts = async (): Promise<EmergencyAlert[]> => {
  const { data, error } = await supabase.rpc('get_active_emergency_alerts');
  if (error) throw rpcError(error);
  return (data ?? []) as EmergencyAlert[];
};

export interface PresenceBoardRow {
  tenant_id: string;
  full_name: string;
  room_no: string;
  status: 'present' | 'absent';
  marked_at: string;
}

export const getPresenceBoard = async (): Promise<PresenceBoardRow[]> => {
  const { data, error } = await supabase.rpc('get_presence_board');
  if (error) throw rpcError(error);
  return (data ?? []) as PresenceBoardRow[];
};

export interface OwnerTenantRow {
  tenant_id: string;
  user_id: string;
  full_name: string;
  email: string;
  phone: string | null;
  category: string;
  property_name: string;
  room_no: string | null;
  bed_label: string | null;
  deposit_paise: number;
  due_paise: number;
  registration_status: string;
  college_name: string | null;
  company_name: string | null;
  joined_at: string;
}

export const getOwnerTenantDirectory = async (): Promise<OwnerTenantRow[]> => {
  const { data, error } = await supabase.rpc('owner_tenant_directory');
  if (error) throw rpcError(error);
  return (data ?? []) as OwnerTenantRow[];
};

export const sendPersonalMessage = async (userId: string, title: string, body: string): Promise<void> => {
  const { error } = await supabase.rpc('send_personal_message', {
    p_user_id: userId,
    p_title: title,
    p_body: body,
  });
  if (error) throw rpcError(error);
};

/**
 * Notify the signed-in owner about an owner-portal action (new warden,
 * property/room changes, etc.). Always writes an in-app notification + audit
 * event. Best-effort emails the owner's registered email via a Supabase Edge
 * Function (`notify-owner-email`) when deployed; failure is silent so the
 * action itself never breaks.
 */
export const notifyOwnerAction = async (input: {
  actorId: string;
  ownerEmail?: string | null;
  title: string;
  body: string;
  action: string;
  tableName: string;
  recordId?: string | null;
  data?: Record<string, unknown>;
  /** Set when the caller already wrote its own audit event for this action. */
  skipAudit?: boolean;
}): Promise<void> => {
  try {
    await sendNotification({
      userId: input.actorId,
      type: 'notice',
      title: input.title,
      body: input.body,
      data: { action: input.action, ...(input.data ?? {}) },
    });
  } catch { /* non-fatal */ }

  if (!input.skipAudit) {
    try {
      await supabase.from('audit_events').insert({
        actor_id: input.actorId,
        action: input.action,
        table_name: input.tableName,
        record_id: input.recordId ?? null,
        new_data: { title: input.title, body: input.body, owner_email: input.ownerEmail ?? null, ...(input.data ?? {}) },
      });
    } catch { /* non-fatal */ }
  }

  // Best-effort real email:
  // 1) Try the Vercel Serverless Function (`/api/notify-owner-email`) first so
  //    email delivery works automatically with free-tier Brevo/Resend/Mailjet
  //    env vars on Vercel without needing Supabase CLI edge-function deploys.
  // 2) Fall back to the Supabase Edge Function (`notify-owner-email`) if set up.
  try {
    if (input.ownerEmail) {
      const payload = {
        subject: input.title,
        text: input.body,
        action: input.action,
      };
      let delivered = false;
      try {
        const { data: sessionData } = await supabase.auth.getSession();
        const accessToken = sessionData?.session?.access_token;
        if (accessToken) {
          const apiBase =
            Platform.OS === 'web'
              ? ''
              : (process.env.EXPO_PUBLIC_APP_URL ?? 'https://avtar-pg-manager.vercel.app').replace(/\/+$/, '');
          const resp = await fetch(`${apiBase}/api/notify-owner-email`, {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${accessToken}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify(payload),
          });
          if (resp.ok) {
            const json = await resp.json().catch(() => ({}));
            if ((json as any)?.sent) delivered = true;
          }
        }
      } catch { /* fall through to Supabase Edge Function */ }

      if (!delivered) {
        await supabase.functions.invoke('notify-owner-email', {
          body: {
            to: input.ownerEmail,
            ...payload,
          },
        });
      }
    }
  } catch { /* no email provider configured / offline — in-app notification already sent */ }
};
