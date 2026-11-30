-- ============================================================
-- 012_client_updates.sql
--
-- Client update checklist (Nov 30):
--   1. Editable property name / rooms / images (private property_photos bucket)
--   2. PAN key self-repair ("PAN encryption key is missing 006")
--   3. Approval-gated tenant registration (server-side, no self-approval)
--   4. Working presence + emergency broadcast with sender details
--   5. Owner tenant directory, personal message and call-ready phone data
--   6. Realtime notifications (publication + UPDATE events)
--
-- Run in Supabase SQL Editor AFTER 011. Safe to re-run.
-- ============================================================


-- ============================================================
-- 1. NOTIFICATION TYPES
-- ============================================================
-- The TypeScript app already uses these values; the database enum
-- never had them, so INSERTs failed silently.
ALTER TYPE public.notification_type ADD VALUE IF NOT EXISTS 'emergency';
ALTER TYPE public.notification_type ADD VALUE IF NOT EXISTS 'message';
ALTER TYPE public.notification_type ADD VALUE IF NOT EXISTS 'invite';
ALTER TYPE public.notification_type ADD VALUE IF NOT EXISTS 'presence';
ALTER TYPE public.notification_type ADD VALUE IF NOT EXISTS 'request_update';


-- ============================================================
-- 2. PAN KEY — seed + owner repair + safe encrypt/decrypt
-- ============================================================
CREATE TABLE IF NOT EXISTS public.app_secrets (
  key        text PRIMARY KEY,
  value      text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.app_secrets ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.app_secrets FROM anon, authenticated;

-- Internal helper: safe to call from SECURITY DEFINER code only.
CREATE OR REPLACE FUNCTION public.ensure_pan_key_internal()
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.app_secrets WHERE key = 'pan_key') THEN
    INSERT INTO public.app_secrets (key, value)
    VALUES ('pan_key', gen_random_uuid()::text || gen_random_uuid()::text);
  END IF;
  RETURN true;
END;
$$;
REVOKE ALL ON FUNCTION public.ensure_pan_key_internal() FROM PUBLIC, anon, authenticated;

-- Owner-visible status/repair RPCs for Settings screen.
CREATE OR REPLACE FUNCTION public.pan_key_status()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.is_owner() THEN
    RAISE EXCEPTION 'Only the Super Admin can check PAN encryption.';
  END IF;
  RETURN jsonb_build_object(
    'exists', EXISTS (SELECT 1 FROM public.app_secrets WHERE key = 'pan_key'),
    'length', COALESCE((SELECT length(value) FROM public.app_secrets WHERE key = 'pan_key'), 0)
  );
END;
$$;
REVOKE ALL ON FUNCTION public.pan_key_status() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.pan_key_status() TO authenticated;

CREATE OR REPLACE FUNCTION public.ensure_pan_key()
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.is_owner() THEN
    RAISE EXCEPTION 'Only the Super Admin can repair the PAN encryption key.';
  END IF;
  RETURN public.ensure_pan_key_internal();
END;
$$;
REVOKE ALL ON FUNCTION public.ensure_pan_key() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.ensure_pan_key() TO authenticated;

CREATE OR REPLACE FUNCTION public.encrypt_pan(pan_text text)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE k text;
BEGIN
  IF pan_text IS NULL OR length(trim(pan_text)) = 0 THEN RETURN NULL; END IF;
  PERFORM public.ensure_pan_key_internal();
  SELECT value INTO k FROM public.app_secrets WHERE key = 'pan_key';
  RETURN encode(pgp_sym_encrypt(upper(trim(pan_text)), k), 'base64');
END;
$$;
REVOKE ALL ON FUNCTION public.encrypt_pan(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.encrypt_pan(text) TO authenticated;

CREATE OR REPLACE FUNCTION public.decrypt_pan(encrypted_pan text)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE k text; raw bytea;
BEGIN
  IF encrypted_pan IS NULL OR length(trim(encrypted_pan)) = 0 THEN RETURN NULL; END IF;
  IF NOT public.is_owner() THEN
    RAISE EXCEPTION 'Only the Super Admin can view PAN numbers.';
  END IF;
  PERFORM public.ensure_pan_key_internal();
  SELECT value INTO k FROM public.app_secrets WHERE key = 'pan_key';
  BEGIN
    raw := decode(trim(encrypted_pan), 'base64');
  EXCEPTION WHEN others THEN
    RAISE EXCEPTION 'Stored PAN is not valid encrypted data.';
  END;
  RETURN upper(trim(convert_from(pgp_sym_decrypt(raw, k), 'UTF8')));
END;
$$;
REVOKE ALL ON FUNCTION public.decrypt_pan(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.decrypt_pan(text) TO authenticated;

SELECT public.ensure_pan_key_internal();


-- ============================================================
-- 3. PROPERTY / ROOM IMAGE STORAGE
-- ============================================================
ALTER TABLE public.properties ADD COLUMN IF NOT EXISTS photo_urls text[] DEFAULT '{}';

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'property_photos', 'property_photos', false, 5242880,
  ARRAY['image/jpeg', 'image/png', 'image/webp']
)
ON CONFLICT (id) DO UPDATE SET
  public = false,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='storage' AND tablename='objects' AND policyname='property_photos_read_all') THEN
    CREATE POLICY "property_photos_read_all" ON storage.objects FOR SELECT TO authenticated
      USING (bucket_id = 'property_photos');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='storage' AND tablename='objects' AND policyname='property_photos_owner_insert') THEN
    CREATE POLICY "property_photos_owner_insert" ON storage.objects FOR INSERT TO authenticated
      WITH CHECK (
        bucket_id = 'property_photos'
        AND public.is_owner()
        AND (storage.foldername(name))[1] IN (SELECT id::text FROM public.properties WHERE owner_id = auth.uid())
      );
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='storage' AND tablename='objects' AND policyname='property_photos_owner_update') THEN
    CREATE POLICY "property_photos_owner_update" ON storage.objects FOR UPDATE TO authenticated
      USING (
        bucket_id = 'property_photos'
        AND public.is_owner()
        AND (storage.foldername(name))[1] IN (SELECT id::text FROM public.properties WHERE owner_id = auth.uid())
      );
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='storage' AND tablename='objects' AND policyname='property_photos_owner_delete') THEN
    CREATE POLICY "property_photos_owner_delete" ON storage.objects FOR DELETE TO authenticated
      USING (
        bucket_id = 'property_photos'
        AND public.is_owner()
        AND (storage.foldername(name))[1] IN (SELECT id::text FROM public.properties WHERE owner_id = auth.uid())
      );
  END IF;
END $$;


-- ============================================================
-- 4. REGISTRATION APPROVAL — close the self-approval RLS hole
-- ============================================================
CREATE OR REPLACE FUNCTION public.guard_registration_status()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_self_resubmit boolean := (
    NEW.status = 'pending'
    AND OLD.status IN ('rejected', 'resubmission')
    AND NEW.user_id = auth.uid()
  );
BEGIN
  IF TG_OP <> 'UPDATE' THEN RETURN NEW; END IF;

  -- Only staff may change who submitted a registration or its decision.
  -- The applicant's own resubmission RPC is the one allowed exception: it
  -- clears the previous decision so the owner can review the new details.
  IF NOT (public.is_owner() OR public.is_warden())
     AND NOT v_self_resubmit
     AND (
       NEW.user_id            IS DISTINCT FROM OLD.user_id OR
       NEW.property_id        IS DISTINCT FROM OLD.property_id OR
       NEW.status             IS DISTINCT FROM OLD.status OR
       NEW.reviewer_id        IS DISTINCT FROM OLD.reviewer_id OR
       NEW.decision_reason    IS DISTINCT FROM OLD.decision_reason OR
       NEW.verification_method IS DISTINCT FROM OLD.verification_method
     ) THEN
    RAISE EXCEPTION 'Only the owner or warden can change registration approval fields.';
  END IF;

  -- Final approval is owner-only. Resubmission by the applicant is allowed.
  IF NEW.status IS DISTINCT FROM OLD.status THEN
    IF public.is_owner() OR v_self_resubmit THEN
      NULL;
    ELSE
      RAISE EXCEPTION 'Only the Super Admin can approve a registration.';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS trg_guard_registration_status ON public.tenant_registrations;
CREATE TRIGGER trg_guard_registration_status
  BEFORE UPDATE ON public.tenant_registrations
  FOR EACH ROW EXECUTE FUNCTION public.guard_registration_status();

-- Server-side status lookup used by login and the pending screen.
CREATE OR REPLACE FUNCTION public.get_registration_status()
RETURNS TABLE (
  status       public.registration_status,
  reason       text,
  full_name    text,
  property_id  uuid,
  submitted_at timestamptz
)
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT r.status, r.decision_reason, r.full_name, r.property_id, r.submitted_at
  FROM public.tenant_registrations r
  WHERE r.user_id = auth.uid()
  ORDER BY r.created_at DESC
  LIMIT 1;
$$;
REVOKE ALL ON FUNCTION public.get_registration_status() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_registration_status() TO authenticated;

CREATE OR REPLACE FUNCTION public.approve_registration(p_registration_id uuid, p_property_id uuid DEFAULT NULL)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  r record;
  target_property uuid;
  tenant_uuid uuid;
  applicant_name text;
BEGIN
  IF NOT public.is_owner() THEN
    RAISE EXCEPTION 'Only the Super Admin can approve a tenant.';
  END IF;

  SELECT * INTO r FROM public.tenant_registrations WHERE id = p_registration_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Registration not found.'; END IF;
  IF r.status = 'approved' THEN
    SELECT id INTO tenant_uuid FROM public.tenants WHERE user_id = r.user_id LIMIT 1;
    RETURN tenant_uuid;
  END IF;

  target_property := COALESCE(
    p_property_id,
    r.property_id,
    (SELECT id FROM public.properties WHERE owner_id = auth.uid() AND is_active ORDER BY created_at LIMIT 1)
  );
  IF target_property IS NULL THEN
    RAISE EXCEPTION 'Create a property in Owner → Rooms before approving tenants.';
  END IF;

  UPDATE public.tenant_registrations
     SET status = 'approved', property_id = target_property, reviewer_id = auth.uid(),
         reviewed_at = now(), decision_reason = 'Approved by Super Admin', updated_at = now()
   WHERE id = p_registration_id;

  INSERT INTO public.tenants (user_id, registration_id, property_id, category, full_name, phone)
  VALUES (r.user_id, r.id, target_property, r.category, r.full_name, r.phone)
  ON CONFLICT (user_id) DO UPDATE SET
    registration_id = EXCLUDED.registration_id,
    property_id = EXCLUDED.property_id,
    full_name = EXCLUDED.full_name,
    phone = EXCLUDED.phone;
  SELECT id INTO tenant_uuid FROM public.tenants WHERE user_id = r.user_id;

  UPDATE public.profiles SET role = 'tenant', is_active = true, updated_at = now() WHERE id = r.user_id;
  applicant_name := COALESCE(r.full_name, 'Your registration');

  INSERT INTO public.notifications (user_id, type, title, body, data)
  VALUES (
    r.user_id, 'approval', 'Registration approved',
    'Your AVTAR PG registration has been approved by the owner. You can now sign in.',
    jsonb_build_object('registration_id', r.id, 'tenant_id', tenant_uuid)
  );

  INSERT INTO public.audit_events (actor_id, action, table_name, record_id, new_data)
  VALUES (auth.uid(), 'OWNER_FINAL_APPROVE', 'tenant_registrations', r.id,
          jsonb_build_object('property_id', target_property));

  RETURN tenant_uuid;
END;
$$;
REVOKE ALL ON FUNCTION public.approve_registration(uuid, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.approve_registration(uuid, uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.reject_registration(p_registration_id uuid, p_reason text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE r record; reason_text text;
BEGIN
  IF NOT public.is_owner() THEN
    RAISE EXCEPTION 'Only the Super Admin can reject a tenant.';
  END IF;
  reason_text := btrim(coalesce(p_reason, ''));
  IF length(reason_text) < 3 THEN
    RAISE EXCEPTION 'A rejection reason is required.';
  END IF;
  SELECT * INTO r FROM public.tenant_registrations WHERE id = p_registration_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Registration not found.'; END IF;

  UPDATE public.tenant_registrations
     SET status = 'rejected', reviewer_id = auth.uid(), reviewed_at = now(),
         decision_reason = reason_text, updated_at = now()
   WHERE id = p_registration_id;

  INSERT INTO public.notifications (user_id, type, title, body, data)
  VALUES (
    r.user_id, 'rejection', 'Registration not approved',
    'Reason: ' || reason_text || ' — you may update your details and resubmit.',
    jsonb_build_object('registration_id', r.id, 'reason', reason_text)
  );

  INSERT INTO public.audit_events (actor_id, action, table_name, record_id, new_data)
  VALUES (auth.uid(), 'OWNER_REJECT_REGISTRATION', 'tenant_registrations', r.id,
          jsonb_build_object('reason', reason_text));
END;
$$;
REVOKE ALL ON FUNCTION public.reject_registration(uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.reject_registration(uuid, text) TO authenticated;

CREATE OR REPLACE FUNCTION public.resubmit_registration(p_registration_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE public.tenant_registrations
     SET status = 'pending', decision_reason = NULL, reviewer_id = NULL,
         reviewed_at = NULL, updated_at = now()
   WHERE id = p_registration_id
     AND user_id = auth.uid()
     AND status IN ('rejected', 'resubmission');
  IF NOT FOUND THEN
    RAISE EXCEPTION 'This registration cannot be resubmitted.';
  END IF;
END;
$$;
REVOKE ALL ON FUNCTION public.resubmit_registration(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.resubmit_registration(uuid) TO authenticated;


-- ============================================================
-- 5. PRESENCE + EMERGENCY BROADCAST
-- ============================================================
ALTER TABLE public.emergency_alerts ADD COLUMN IF NOT EXISTS alert_type text;
ALTER TABLE public.emergency_alerts ADD COLUMN IF NOT EXISTS severity text DEFAULT 'high';
ALTER TABLE public.emergency_alerts ADD COLUMN IF NOT EXISTS sender_name text;
ALTER TABLE public.emergency_alerts ADD COLUMN IF NOT EXISTS sender_phone text;
ALTER TABLE public.emergency_alerts ADD COLUMN IF NOT EXISTS room_no text;
ALTER TABLE public.emergency_alerts ADD COLUMN IF NOT EXISTS bed_label text;
ALTER TABLE public.emergency_alerts ADD COLUMN IF NOT EXISTS property_name text;
ALTER TABLE public.emergency_alerts ADD COLUMN IF NOT EXISTS resolution_note text;
ALTER TABLE public.emergency_alerts ADD COLUMN IF NOT EXISTS recipient_count int DEFAULT 0;

CREATE OR REPLACE FUNCTION public.mark_presence(p_status public.presence_status)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_tenant uuid := public.my_tenant_id();
  v_property uuid;
  v_room uuid;
  v_name text;
  v_id uuid;
BEGIN
  IF v_tenant IS NULL THEN
    RAISE EXCEPTION 'Presence needs an active tenancy. Ask the owner to allot a room first.';
  END IF;
  SELECT tn.property_id, tn.room_id, t.full_name INTO v_property, v_room, v_name
  FROM public.tenants t
  JOIN public.tenancies tn ON tn.tenant_id = t.id AND tn.status = 'active'
  WHERE t.id = v_tenant
  ORDER BY tn.created_at DESC LIMIT 1;
  IF v_property IS NULL OR v_room IS NULL THEN
    RAISE EXCEPTION 'No active room allotment found. Contact the warden.';
  END IF;

  INSERT INTO public.daily_presence (tenant_id, property_id, room_id, presence_date, status)
  VALUES (v_tenant, v_property, v_room, CURRENT_DATE, p_status)
  ON CONFLICT (tenant_id, presence_date)
  DO UPDATE SET status = EXCLUDED.status, marked_at = now()
  RETURNING id INTO v_id;

  INSERT INTO public.notifications (user_id, type, title, body, data)
  SELECT p.id, 'presence',
         CASE WHEN p_status = 'present' THEN 'Tenant marked present' ELSE 'Tenant marked absent' END,
         COALESCE(v_name, 'A tenant') || ' marked ' || p_status::text || ' today.',
         jsonb_build_object('tenant_id', v_tenant, 'room_id', v_room, 'date', CURRENT_DATE)
  FROM public.profiles p
  WHERE p.role IN ('owner', 'warden') AND p.is_active;

  RETURN v_id;
END;
$$;
REVOKE ALL ON FUNCTION public.mark_presence(public.presence_status) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.mark_presence(public.presence_status) TO authenticated;

CREATE OR REPLACE FUNCTION public.send_emergency_alert(
  p_alert_type text,
  p_description text DEFAULT NULL,
  p_severity text DEFAULT 'high'
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_tenant uuid := public.my_tenant_id();
  v_property uuid;
  v_property_name text;
  v_room_no text;
  v_bed_label text;
  v_sender text;
  v_phone text;
  v_type text;
  v_desc text;
  v_id uuid;
  v_recipients int;
BEGIN
  v_type := NULLIF(btrim(coalesce(p_alert_type, '')), '');
  IF v_type IS NULL THEN RAISE EXCEPTION 'Select the type of emergency.'; END IF;
  v_desc := NULLIF(btrim(coalesce(p_description, '')), '');

  IF v_tenant IS NULL THEN
    RAISE EXCEPTION 'An active room allotment is required to send an emergency alert.';
  END IF;

  SELECT tn.property_id, r.room_no, b.label, t.full_name, t.phone, pr.name
    INTO v_property, v_room_no, v_bed_label, v_sender, v_phone, v_property_name
  FROM public.tenants t
  JOIN public.tenancies tn ON tn.tenant_id = t.id AND tn.status = 'active'
  JOIN public.rooms r ON r.id = tn.room_id
  LEFT JOIN public.beds b ON b.id = tn.bed_id
  JOIN public.properties pr ON pr.id = tn.property_id
  WHERE t.id = v_tenant
  ORDER BY tn.created_at DESC LIMIT 1;

  IF v_property IS NULL THEN
    RAISE EXCEPTION 'No active room allotment found. Contact the warden.';
  END IF;

  INSERT INTO public.emergency_alerts (
    tenant_id, property_id, room_id, reason, description, alert_type, severity,
    sender_name, sender_phone, room_no, bed_label, property_name
  )
  SELECT v_tenant, v_property, tn.room_id, v_type, v_desc,
         v_type, coalesce(NULLIF(btrim(p_severity), ''), 'high'),
         v_sender, v_phone, v_room_no, v_bed_label, v_property_name
  FROM public.tenancies tn
  WHERE tn.tenant_id = v_tenant AND tn.status = 'active'
  ORDER BY tn.created_at DESC LIMIT 1
  RETURNING id INTO v_id;

  INSERT INTO public.notifications (user_id, type, title, body, data)
  SELECT p.id,
         'emergency'::public.notification_type,
         '🚨 ' || v_type || ' emergency — ' || COALESCE(v_room_no, 'unknown room'),
         COALESCE(v_sender, 'A tenant') || ' (Room ' || COALESCE(v_room_no, '?') ||
           CASE WHEN v_bed_label IS NOT NULL THEN '/' || v_bed_label ELSE '' END ||
           ', ' || COALESCE(v_phone, 'no phone') || '): ' || v_type ||
           CASE WHEN v_desc IS NOT NULL THEN ' — ' || v_desc ELSE '' END,
         jsonb_build_object(
           'alert_id', v_id, 'alert_type', v_type, 'sender_name', v_sender,
           'room_no', v_room_no, 'bed_label', v_bed_label, 'phone', v_phone,
           'property_name', v_property_name, 'severity', p_severity
         )
  FROM public.profiles p
  WHERE p.is_active AND p.role IN ('owner', 'warden', 'tenant');
  GET DIAGNOSTICS v_recipients = ROW_COUNT;

  UPDATE public.emergency_alerts SET recipient_count = v_recipients WHERE id = v_id;
  RETURN v_id;
END;
$$;
REVOKE ALL ON FUNCTION public.send_emergency_alert(text, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.send_emergency_alert(text, text, text) TO authenticated;

CREATE OR REPLACE FUNCTION public.resolve_emergency_alert(p_alert_id uuid, p_note text DEFAULT NULL)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE a record;
BEGIN
  IF NOT public.is_warden() THEN
    RAISE EXCEPTION 'Only the owner or warden can resolve an emergency.';
  END IF;
  SELECT * INTO a FROM public.emergency_alerts WHERE id = p_alert_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Alert not found.'; END IF;

  UPDATE public.emergency_alerts
     SET is_active = false, resolved_at = now(), resolution_note = NULLIF(btrim(coalesce(p_note, '')), '')
   WHERE id = p_alert_id;

  INSERT INTO public.notifications (user_id, type, title, body, data)
  SELECT t.user_id, 'emergency', 'Emergency alert resolved',
         'Your ' || a.alert_type || ' alert has been marked resolved by the PG staff.',
         jsonb_build_object('alert_id', p_alert_id)
  FROM public.tenants t WHERE t.id = a.tenant_id;
END;
$$;
REVOKE ALL ON FUNCTION public.resolve_emergency_alert(uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.resolve_emergency_alert(uuid, text) TO authenticated;

CREATE OR REPLACE FUNCTION public.get_active_emergency_alerts()
RETURNS TABLE (
  id uuid, alert_type text, severity text, description text,
  sender_name text, sender_phone text, room_no text, bed_label text,
  property_name text, is_active boolean, created_at timestamptz,
  resolved_at timestamptz, resolution_note text, recipient_count int
)
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT a.id, a.alert_type, a.severity,
         COALESCE(a.description, a.reason) AS description,
         a.sender_name, a.sender_phone, a.room_no, a.bed_label, a.property_name,
         a.is_active, a.created_at, a.resolved_at, a.resolution_note,
         a.recipient_count
  FROM public.emergency_alerts a
  ORDER BY a.created_at DESC
  LIMIT 100;
$$;
REVOKE ALL ON FUNCTION public.get_active_emergency_alerts() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_active_emergency_alerts() TO authenticated;

CREATE OR REPLACE FUNCTION public.get_presence_board()
RETURNS TABLE (
  tenant_id uuid, full_name text, room_no text,
  status public.presence_status, marked_at timestamptz
)
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT dp.tenant_id, t.full_name, r.room_no, dp.status, dp.marked_at
  FROM public.daily_presence dp
  JOIN public.tenants t ON t.id = dp.tenant_id
  JOIN public.rooms r ON r.id = dp.room_id
  WHERE dp.presence_date = CURRENT_DATE
    AND (public.is_owner() OR public.is_warden() OR dp.property_id = public.my_property_id())
  ORDER BY dp.marked_at DESC
  LIMIT 100;
$$;
REVOKE ALL ON FUNCTION public.get_presence_board() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_presence_board() TO authenticated;


-- ============================================================
-- 6. OWNER TENANT DIRECTORY + PERSONAL MESSAGE
-- ============================================================
CREATE OR REPLACE FUNCTION public.owner_tenant_directory()
RETURNS TABLE (
  tenant_id uuid, user_id uuid, full_name text, email text, phone text,
  category text, property_name text, room_no text, bed_label text,
  deposit_paise bigint, due_paise bigint, registration_status text,
  college_name text, company_name text, joined_at timestamptz
)
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT t.id, t.user_id, t.full_name, p.email, t.phone, t.category::text,
         pr.name, r.room_no, b.label,
         COALESCE(d.deposit, 0), COALESCE(d.due, 0),
         tr.status::text, tr.college_name, tr.company_name, t.joined_at
  FROM public.tenants t
  JOIN public.profiles p ON p.id = t.user_id
  JOIN public.properties pr ON pr.id = t.property_id
  LEFT JOIN public.tenancies tn ON tn.tenant_id = t.id AND tn.status = 'active'
  LEFT JOIN public.rooms r ON r.id = tn.room_id
  LEFT JOIN public.beds b ON b.id = tn.bed_id
  LEFT JOIN public.tenant_registrations tr ON tr.id = t.registration_id
  LEFT JOIN LATERAL (
    SELECT
      (SELECT COALESCE(SUM(dt.amount), 0) FROM public.deposit_transactions dt WHERE dt.tenancy_id = tn.id) AS deposit,
      (SELECT COALESCE(SUM(i.balance_due), 0) FROM public.invoices i
        WHERE i.tenant_id = t.id AND i.status <> 'paid') AS due
  ) d ON true
  WHERE public.is_owner()
     OR (public.is_warden() AND t.property_id IN (SELECT public.warden_property_ids()))
  ORDER BY t.joined_at DESC;
$$;
REVOKE ALL ON FUNCTION public.owner_tenant_directory() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.owner_tenant_directory() TO authenticated;

CREATE OR REPLACE FUNCTION public.send_personal_message(p_user_id uuid, p_title text, p_body text)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE v_id uuid;
BEGIN
  IF NOT public.is_warden() THEN
    RAISE EXCEPTION 'Only the owner or warden can send a personal message.';
  END IF;
  IF NULLIF(btrim(coalesce(p_title, '')), '') IS NULL OR NULLIF(btrim(coalesce(p_body, '')), '') IS NULL THEN
    RAISE EXCEPTION 'A title and message are required.';
  END IF;
  INSERT INTO public.notifications (user_id, type, title, body, data)
  VALUES (p_user_id, 'message'::public.notification_type, btrim(p_title), btrim(p_body),
          jsonb_build_object('sender_id', auth.uid(), 'personal', true))
  RETURNING id INTO v_id;
  RETURN v_id;
END;
$$;
REVOKE ALL ON FUNCTION public.send_personal_message(uuid, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.send_personal_message(uuid, text, text) TO authenticated;


-- ============================================================
-- 7. REALTIME PUBLICATION + REPLICA IDENTITY
-- ============================================================
DO $$
DECLARE t text;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_catalog.pg_publication WHERE pubname = 'supabase_realtime') THEN
    RAISE NOTICE 'supabase_realtime publication missing - skipped.';
    RETURN;
  END IF;
  FOREACH t IN ARRAY ARRAY[
    'notices', 'notifications', 'profiles', 'tenant_requests',
    'emergency_alerts', 'complaints', 'daily_presence',
    'tenant_registrations', 'properties', 'rooms', 'tenants', 'tenancies'
  ] LOOP
    IF to_regclass('public.' || t) IS NULL THEN CONTINUE; END IF;
    IF NOT EXISTS (
      SELECT 1 FROM pg_catalog.pg_publication_tables
      WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = t
    ) THEN
      EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE public.%I', t);
    END IF;
  END LOOP;
END $$;

-- UPDATE events need the old row too (is_read toggles, alert resolution).
ALTER TABLE public.notifications REPLICA IDENTITY FULL;
ALTER TABLE public.emergency_alerts REPLICA IDENTITY FULL;


-- ============================================================
-- 8. FACTORY SETTINGS (wiped by the full production reset)
-- ============================================================
INSERT INTO public.app_settings (key, value)
SELECT 'terms_gate_enabled', 'true'
WHERE NOT EXISTS (SELECT 1 FROM public.app_settings WHERE key = 'terms_gate_enabled');

INSERT INTO public.app_settings (key, value)
SELECT 'terms_conditions', 'By using AVTAR PG Manager you agree to pay rent on time, keep the property and its amenities in good condition, respect co-tenants and staff, and provide truthful registration information. The owner may use your contact details only for PG operations. Violations may lead to notice or checkout as per the rules displayed by the owner.'
WHERE NOT EXISTS (SELECT 1 FROM public.app_settings WHERE key = 'terms_conditions');

INSERT INTO public.app_settings (key, value)
SELECT 'privacy_policy', 'AVTAR PG Manager collects only the details needed to manage your tenancy: identity and KYC documents, contact numbers, room allotment, attendance/presence and payment records. Documents are stored in private storage and PAN numbers are encrypted at rest. Data is visible only to you, the owner and assigned wardens. We never sell personal data. You may request export or deletion through the PG office.'
WHERE NOT EXISTS (SELECT 1 FROM public.app_settings WHERE key = 'privacy_policy');


-- ============================================================
-- VERIFY
-- ============================================================
-- SELECT key, value FROM public.app_settings ORDER BY key;
-- SELECT key, length(value) AS key_length FROM public.app_secrets;
-- SELECT proname FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
--   WHERE n.nspname='public' AND proname IN (
--     'pan_key_status','ensure_pan_key','get_registration_status',
--     'approve_registration','reject_registration','resubmit_registration',
--     'mark_presence','send_emergency_alert','resolve_emergency_alert',
--     'get_active_emergency_alerts','get_presence_board',
--     'owner_tenant_directory','send_personal_message');
-- SELECT tablename FROM pg_publication_tables
--   WHERE pubname='supabase_realtime' AND schemaname='public' ORDER BY tablename;
