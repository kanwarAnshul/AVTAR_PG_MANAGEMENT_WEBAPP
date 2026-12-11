import React, { useState } from 'react';
import { View, StyleSheet, ScrollView, TouchableOpacity, RefreshControl, Modal, Image, ActivityIndicator, Linking } from 'react-native';
import Text from '../../src/components/ui/AppText';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase, getSignedUrl } from '../../src/lib/supabase';
import { Colors, Typography, Spacing, BorderRadius } from '../../src/constants/theme';
import { useThemeStore } from '../../src/stores/themeStore';
import { formatDate } from '../../src/utils/helpers';
import { approveRegistration, rejectRegistration } from '../../src/services/messaging';
import { useAuthStore } from '../../src/stores/authStore';
import { Card } from '../../src/components/ui/Card';
import { Badge } from '../../src/components/ui/Badge';
import { Button } from '../../src/components/ui/Button';
import { Input } from '../../src/components/ui/Input';
import { ScreenHeader, EmptyState, LoadingView, ConfirmDialog } from '../../src/components/ui';

type Banner = { type: 'success' | 'error'; text: string } | null;

// Alert.alert() is a no-op on react-native-web, which made approval
// errors look like the button "did nothing". Every result is shown
// inside the screen instead.
const DetailRow = ({ label, value, theme }: { label: string; value: any; theme: any }) => (
  <View style={styles.detailRow}>
    <Text style={[styles.dLabel, { color: theme.textSecondary }]}>{label}</Text>
    <Text style={[styles.dVal, { color: theme.text }]}>
      {value === null || value === undefined || value === '' ? '—' : String(value)}
    </Text>
  </View>
);

export default function OwnerApprovalsScreen() {
  const { isDark } = useThemeStore();
  const theme = isDark ? Colors.dark : Colors.light;
  const { user } = useAuthStore();
  const queryClient = useQueryClient();

  const [selectedReg, setSelectedReg] = useState<any>(null);
  const [docUrls, setDocUrls] = useState<Record<string, string>>({});
  const [docErrors, setDocErrors] = useState<string[]>([]);
  const [docsLoading, setDocsLoading] = useState(false);
  const [decryptedPan, setDecryptedPan] = useState<string | null>(null);
  const [panError, setPanError] = useState<string | null>(null);
  const [actionLoading, setActionLoading] = useState(false);
  const [selectedPropertyId, setSelectedPropertyId] = useState<string | null>(null);
  const [reviewError, setReviewError] = useState('');
  const [banner, setBanner] = useState<Banner>(null);
  const [regRejectTarget, setRegRejectTarget] = useState<any>(null);
  const [regRejectReason, setRegRejectReason] = useState('');
  const [regRejectError, setRegRejectError] = useState('');
  const [regLimit, setRegLimit] = useState(50);

  // Checkout requests (migration 010)
  const [checkoutToApprove, setCheckoutToApprove] = useState<any>(null);
  const [rejectTarget, setRejectTarget] = useState<any>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [rejectError, setRejectError] = useState('');
  const [checkoutBusy, setCheckoutBusy] = useState(false);

  const { data: queue = [], isLoading, refetch, isRefetching } = useQuery({
    queryKey: ['owner-approvals-queue', regLimit],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('tenant_registrations')
        .select(
          'id, user_id, property_id, full_name, phone, category, status, verification_method, decision_reason, college_name, company_name, photo_url, address_proof_url, aadhaar_front_url, aadhaar_back_url, pan_encrypted, created_at'
        )
        .order('created_at', { ascending: false })
        .limit(regLimit);

      if (error) throw error;
      return data || [];
    },
  });

  const { data: properties = [], refetch: refetchProperties } = useQuery({
    queryKey: ['owner-properties-list'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('properties')
        .select('id, name')
        .eq('is_active', true)
        .order('created_at');
      if (error) throw error;
      return data || [];
    },
  });

  const loadDocuments = async (reg: any) => {
    setDocsLoading(true);
    setDocUrls({});
    setDocErrors([]);

    const urls: Record<string, string> = {};
    const errors: string[] = [];
    const docs: [string, string | null, string][] = [
      ['photo', reg.photo_url, 'Passport photo'],
      ['addressProof', reg.address_proof_url, 'Address proof'],
      ['aadhaarFront', reg.aadhaar_front_url, 'Aadhaar front'],
      ['aadhaarBack', reg.aadhaar_back_url, 'Aadhaar back'],
    ];

    await Promise.all(
      docs.map(async ([key, path, label]) => {
        if (!path) return;
        try {
          const url = await getSignedUrl('tenant_docs', path, 300);
          if (url) urls[key] = url;
          else errors.push(`${label}: empty secure link`);
        } catch (err: any) {
          errors.push(`${label}: ${err?.message ?? 'could not load'}`);
        }
      })
    );

    setDocUrls(urls);
    setDocErrors(errors);
    setDocsLoading(false);
  };

  const handleOpenReview = async (reg: any) => {
    // Show whatever the list already has immediately, then refresh the
    // row so the owner always reviews the latest warden notes/KYC state.
    setSelectedReg(reg);
    setReviewError('');
    setDecryptedPan(null);
    setPanError(null);
    setDocUrls({});
    setDocErrors([]);

    // Refresh the property list first: the owner may have created their
    // first property after the tenant registered, and approving needs one.
    let availableProperties = properties;
    try {
      const freshProperties = await refetchProperties();
      if (freshProperties.data) availableProperties = freshProperties.data;
    } catch {
      // Cached list is still usable.
    }

    const usableProperty =
      reg.property_id && availableProperties.some((p: any) => p.id === reg.property_id)
        ? reg.property_id
        : availableProperties[0]?.id ?? null;
    setSelectedPropertyId(usableProperty);

    loadDocuments(reg);

    if (reg.pan_encrypted) {
      try {
        const { data, error } = await supabase.rpc('decrypt_pan', {
          encrypted_pan: reg.pan_encrypted,
        });
        if (error || !data) {
          setPanError(
            error?.message ||
              'PAN could not be decrypted. Open Owner → Settings → PAN encryption to repair the key, then reopen this review.'
          );
        } else {
          setDecryptedPan(String(data));
        }
      } catch (err: any) {
        setPanError(
          err?.message ||
            'PAN could not be decrypted. Open Owner → Settings → PAN encryption to repair the key, then reopen this review.'
        );
      }
    }

    try {
      const { data: fresh } = await supabase
        .from('tenant_registrations')
        .select('*')
        .eq('id', reg.id)
        .maybeSingle();
      if (fresh) setSelectedReg(fresh);
    } catch {
      // The list row is enough if the refresh fails.
    }
  };

  const closeReview = () => {
    if (actionLoading) return;
    setSelectedReg(null);
    setReviewError('');
    setDocUrls({});
    setDocErrors([]);
  };

  const approveOwnerMutation = useMutation({
    mutationFn: async ({ regId, propertyId }: { regId: string; propertyId: string }) => {
      setActionLoading(true);
      setReviewError('');
      // Server-side RPC: status, tenant record, activation, notification
      // and audit are written atomically. A tenant can never self-approve.
      return approveRegistration(regId, propertyId);
    },
    onSuccess: async (_tenantId, vars) => {
      const approvedName =
        queue.find((r: any) => r.id === vars.regId)?.full_name ?? selectedReg?.full_name ?? 'Tenant';
      setActionLoading(false);
      setSelectedReg(null);
      setBanner({
        type: 'success',
        text: `${approvedName} approved. Login is active and their notification has been sent.`,
      });
      queryClient.invalidateQueries({ queryKey: ['owner-approvals-queue'] });
      queryClient.invalidateQueries({ queryKey: ['owner-overall-stats'] });
      queryClient.invalidateQueries({ queryKey: ['owner-tenant-directory'] });
      queryClient.invalidateQueries({ queryKey: ['owner-tenants'] });
      queryClient.invalidateQueries({ queryKey: ['owner-reallocate-tenants'] });
      queryClient.invalidateQueries({ queryKey: ['warden-registrations-queue'] });
      refetch();
      try {
        const { notifyOwnerAction } = await import('../../src/services/messaging');
        const ownerEmail = (user as any)?.email ?? (await supabase.auth.getUser()).data.user?.email ?? null;
        await notifyOwnerAction({
          actorId: user?.id ?? '',
          ownerEmail,
          title: 'Tenant finally approved',
          body: `${approvedName}'s registration was finally approved by the owner.`,
          action: 'OWNER_FINAL_APPROVE',
          tableName: 'tenant_registrations',
          recordId: vars.regId,
          skipAudit: true,
        });
      } catch { /* non-fatal */ }
    },
    onError: (err: any, vars) => {
      setActionLoading(false);
      setReviewError(
        `${err?.message || 'Approval failed.'}\nRegistration: ${vars?.regId ?? 'unknown'}`
      );
    },
  });

  const rejectRegistrationMutation = useMutation({
    mutationFn: async () => {
      if (!regRejectTarget) return;
      setActionLoading(true);
      await rejectRegistration(regRejectTarget.id, regRejectReason.trim());
    },
    onSuccess: async () => {
      const rejectedId = regRejectTarget?.id ?? null;
      const rejectedName = regRejectTarget?.full_name ?? 'Tenant';
      const reason = regRejectReason.trim();
      setActionLoading(false);
      setRegRejectTarget(null);
      setRegRejectReason('');
      setBanner({
        type: 'success',
        text: `${rejectedName}'s registration was rejected and the reason was sent to them.`,
      });
      queryClient.invalidateQueries({ queryKey: ['owner-approvals-queue'] });
      queryClient.invalidateQueries({ queryKey: ['owner-overall-stats'] });
      refetch();
      try {
        const { notifyOwnerAction } = await import('../../src/services/messaging');
        const ownerEmail = (user as any)?.email ?? (await supabase.auth.getUser()).data.user?.email ?? null;
        await notifyOwnerAction({
          actorId: user?.id ?? '',
          ownerEmail,
          title: 'Registration rejected',
          body: `${rejectedName}'s registration was rejected (${reason}).`,
          action: 'OWNER_REJECT_REGISTRATION',
          tableName: 'tenant_registrations',
          recordId: rejectedId,
          skipAudit: true,
        });
      } catch { /* non-fatal */ }
    },
    onError: (err: any) => {
      setActionLoading(false);
      setRegRejectError(err?.message || 'Could not reject this registration.');
    },
  });

  // ── Checkout requests: form filled by the tenant, decided here ──
  const { data: checkoutQueue = [], refetch: refetchCheckouts } = useQuery({
    queryKey: ['owner-checkout-requests'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('checkout_requests')
        .select('*, tenant:tenants(user_id, registration_id)')
        .order('created_at', { ascending: false });
      if (error) throw error;
      return data || [];
    },
  });

  const approveCheckoutMutation = useMutation({
    mutationFn: async (req: any) => {
      setCheckoutBusy(true);

      // 1. Remember every uploaded document path BEFORE the purge.
      const docPaths: string[] = [];
      const photoPaths: string[] = [];
      const tenantUserId = req.tenant?.user_id;
      if (tenantUserId) {
        const { data: files } = await supabase.storage
          .from('tenant_docs')
          .list(tenantUserId, { limit: 200 });
        (files || []).forEach((f: any) => {
          if (f?.name) docPaths.push(`${tenantUserId}/${f.name}`);
        });
      }
      if (req.tenant_id) {
        const { data: files } = await supabase.storage
          .from('complaint_photos')
          .list(req.tenant_id, { limit: 200 });
        (files || []).forEach((f: any) => {
          if (f?.name) photoPaths.push(`${req.tenant_id}/${f.name}`);
        });
      }

      // 2. Server side: archive to former_tenants, then delete everything.
      const { error } = await supabase.rpc('decide_checkout', {
        p_request_id: req.id,
        p_approve: true,
      });
      if (error) {
        if ((error as any)?.code === 'PGRST202') {
          throw new Error(
            'Checkout service is not enabled yet. Run supabase/migrations/010_checkout_and_policies.sql in the Supabase SQL Editor first.'
          );
        }
        throw new Error(error.message || 'Checkout approval failed');
      }

      // 3. Delete the document files themselves. Best effort: the DB rows
      //    are already gone, so anything left is unreachable anyway.
      if (docPaths.length) {
        const { error: rmErr } = await supabase.storage.from('tenant_docs').remove(docPaths);
        if (rmErr) console.warn('[checkout] tenant_docs purge:', rmErr.message);
      }
      if (photoPaths.length) {
        const { error: rmErr } = await supabase.storage.from('complaint_photos').remove(photoPaths);
        if (rmErr) console.warn('[checkout] complaint_photos purge:', rmErr.message);
      }

      return true;
    },
    onSuccess: async (_data, vars) => {
      setCheckoutBusy(false);
      setCheckoutToApprove(null);
      refetchCheckouts();
      queryClient.invalidateQueries({ queryKey: ['owner-approvals-queue'] });
      queryClient.invalidateQueries({ queryKey: ['former-tenants'] });
      queryClient.invalidateQueries({ queryKey: ['owner-overall-stats'] });
      setBanner({
        type: 'success',
        text: 'Checkout approved. The tenant is archived under Former Tenants and their personal documents/records were deleted.',
      });
      try {
        const { notifyOwnerAction } = await import('../../src/services/messaging');
        const ownerEmail = (user as any)?.email ?? (await supabase.auth.getUser()).data.user?.email ?? null;
        await notifyOwnerAction({
          actorId: user?.id ?? '',
          ownerEmail,
          title: 'Tenant checkout approved',
          body: 'A tenant checkout was approved and the tenant was archived under Former Tenants.',
          action: 'OWNER_APPROVE_CHECKOUT',
          tableName: 'checkout_requests',
          recordId: vars?.id ?? null,
          data: { tenant_id: vars?.tenant_id ?? null },
          skipAudit: true,
        });
      } catch { /* non-fatal */ }
    },
    onError: (err: any) => {
      setCheckoutBusy(false);
      setCheckoutToApprove(null);
      setBanner({
        type: 'error',
        text: err?.message || 'Checkout was not approved. Please try again.',
      });
    },
  });

  const rejectCheckoutMutation = useMutation({
    mutationFn: async (req: any) => {
      setCheckoutBusy(true);
      const { error } = await supabase.rpc('decide_checkout', {
        p_request_id: req.id,
        p_approve: false,
        p_reason: rejectReason.trim(),
      });
      if (error) {
        if ((error as any)?.code === 'PGRST202') {
          throw new Error(
            'Checkout service is not enabled yet. Run supabase/migrations/010_checkout_and_policies.sql in the Supabase SQL Editor first.'
          );
        }
        throw new Error(error.message || 'Could not reject the request');
      }
      return true;
    },
    onSuccess: async (_data, req) => {
      const reason = rejectReason.trim();
      setCheckoutBusy(false);
      setRejectTarget(null);
      setRejectReason('');
      refetchCheckouts();
      queryClient.invalidateQueries({ queryKey: ['owner-approvals-queue'] });
      setBanner({
        type: 'success',
        text: 'Checkout request rejected and the tenant was notified with your reason.',
      });
      try {
        const { notifyOwnerAction } = await import('../../src/services/messaging');
        const ownerEmail = (user as any)?.email ?? (await supabase.auth.getUser()).data.user?.email ?? null;
        await notifyOwnerAction({
          actorId: user?.id ?? '',
          ownerEmail,
          title: 'Checkout request rejected',
          body: `${req?.tenant_name ?? 'Tenant'}'s checkout request was rejected (${reason}).`,
          action: 'OWNER_REJECT_CHECKOUT',
          tableName: 'checkout_requests',
          recordId: req?.id ?? null,
          skipAudit: true,
        });
      } catch { /* non-fatal */ }
    },
    onError: (err: any) => {
      setCheckoutBusy(false);
      setRejectError(err?.message || 'Could not reject the checkout request.');
    },
  });

  if (isLoading) return <LoadingView message="Loading master registrations..." />;

  const pending = queue.filter((r: any) => r.status === 'pending');
  const processed = queue.filter((r: any) => r.status !== 'pending');
  const checkoutPending = checkoutQueue.filter((r: any) => r.status === 'pending');
  const checkoutDecided = checkoutQueue.filter((r: any) => r.status !== 'pending');

  const canAct = selectedReg?.status === 'pending';

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: theme.background }]}>
      <ScreenHeader
        title="Owner Approvals & Signoff"
        subtitle={`${pending.length} pending final authority decision`}
      />

      {banner && (
        <View
          style={[
            styles.banner,
            {
              backgroundColor:
                banner.type === 'success' ? Colors.success + '18' : Colors.error + '18',
              borderColor: banner.type === 'success' ? Colors.success + '55' : Colors.error + '55',
            },
          ]}
        >
          <Text
            style={[
              styles.bannerText,
              { color: banner.type === 'success' ? Colors.success : theme.error },
            ]}
          >
            {banner.text}
          </Text>
          <TouchableOpacity onPress={() => setBanner(null)} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
            <Text style={{ color: theme.textSecondary, fontSize: 16 }}>✕</Text>
          </TouchableOpacity>
        </View>
      )}

      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={
          <RefreshControl
            refreshing={isRefetching}
            onRefresh={() => {
              refetch();
              refetchProperties();
            }}
            tintColor={theme.primary}
          />
        }
      >
        <Text style={[styles.sectionHeading, { color: theme.text }]}>ACTION REQUIRED</Text>
        {pending.length === 0 ? (
          <EmptyState
            icon="🎉"
            title="No Pending Approvals"
            description="All tenant submissions have been reviewed and finalized."
          />
        ) : (
          pending.map((reg: any) => (
            <Card key={reg.id} style={styles.card}>
              <TouchableOpacity activeOpacity={0.85} onPress={() => handleOpenReview(reg)}>
                <View style={styles.cardTop}>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.name, { color: theme.text }]}>{reg.full_name}</Text>
                    <Text style={[styles.sub, { color: theme.textSecondary }]}>
                      {reg.category === 'student'
                        ? `🎓 ${reg.college_name || 'Student'}`
                        : `💼 ${reg.company_name || 'Employee'}`}
                    </Text>
                    <Text style={[styles.date, { color: theme.textMuted }]}>
                      Submitted {formatDate(reg.created_at)}
                    </Text>
                    {reg.verification_method ? (
                      <Text style={[styles.verifiedHint, { color: Colors.success }]}>
                        ✓ Warden verified ({reg.verification_method})
                      </Text>
                    ) : null}
                  </View>
                  <Badge label={reg.status} status={reg.status} />
                </View>

                <View style={[styles.cardBottom, { borderTopColor: theme.border }]}>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.reviewAction, { color: theme.primary }]}>
                      👑 Review & Approve Final →
                    </Text>
                    <Text style={[styles.reviewHint, { color: theme.textMuted }]}>
                      Tap to open full details, KYC photos & Aadhaar
                    </Text>
                  </View>
                </View>
              </TouchableOpacity>
            </Card>
          ))
        )}

        {processed.length > 0 && (
          <>
            <Text style={[styles.sectionHeading, { color: theme.text, marginTop: Spacing.xl }]}>
              RECENTLY DECIDED
            </Text>
            {processed.slice(0, 10).map((reg: any) => (
              <Card key={reg.id} style={styles.processedCard}>
                <TouchableOpacity activeOpacity={0.85} onPress={() => handleOpenReview(reg)}>
                  <View style={styles.processedRow}>
                    <View style={{ flex: 1, paddingRight: Spacing.sm }}>
                      <Text style={[styles.name, { color: theme.text }]}>{reg.full_name}</Text>
                      <Text style={[styles.sub, { color: theme.textSecondary }]}>
                        {reg.category?.toUpperCase()} · {formatDate(reg.created_at)}
                      </Text>
                    </View>
                    <Badge label={reg.status} status={reg.status} size="sm" />
                  </View>
                </TouchableOpacity>
              </Card>
            ))}
            {queue.length >= regLimit && (
              <Button
                title="Load more registrations"
                variant="outline"
                size="sm"
                onPress={() => setRegLimit((prev) => prev + 50)}
                style={{ marginTop: Spacing.sm }}
              />
            )}
          </>
        )}

        {/* ── Checkout requests (date + time + feedback) ── */}
        <Text style={[styles.sectionHeading, { color: theme.text, marginTop: Spacing.xl }]}>
          🚪 CHECKOUT REQUESTS
        </Text>
        {checkoutPending.length === 0 ? (
          <EmptyState
            icon="🚪"
            title="No Checkout Requests"
            description="Tenant move-out forms (date, time and feedback) appear here for your approval."
          />
        ) : (
          checkoutPending.map((req: any) => (
            <Card key={req.id} style={styles.card}>
              <View style={styles.cardTop}>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.name, { color: theme.text }]}>{req.tenant_name}</Text>
                  <Text style={[styles.sub, { color: theme.textSecondary }]}>
                    📅 {formatDate(req.check_out_date)} · 🕐 {req.check_out_time}
                    {req.room_label ? ` · Room ${req.room_label}` : ''}
                    {req.bed_label ? ` · Bed ${req.bed_label}` : ''}
                  </Text>
                  <Text style={[styles.date, { color: theme.textMuted }]}>
                    Requested {formatDate(req.created_at)}
                  </Text>
                </View>
                <Badge label="pending" status="pending" />
              </View>

              <View style={[styles.feedbackBox, { backgroundColor: theme.surfaceAlt }]}>
                <Text style={[styles.feedbackLabel, { color: theme.textSecondary }]}>
                  TENANT FEEDBACK
                </Text>
                <Text style={[styles.feedback, { color: theme.text }]}>{req.feedback}</Text>
              </View>

              <View style={styles.checkoutBtns}>
                <Button
                  title="Reject"
                  variant="secondary"
                  size="sm"
                  onPress={() => {
                    setRejectTarget(req);
                    setRejectReason('');
                    setRejectError('');
                  }}
                  style={{ flex: 1, marginRight: Spacing.sm }}
                />
                <Button
                  title="✅ Approve & Delete Data"
                  variant="danger"
                  size="sm"
                  onPress={() => setCheckoutToApprove(req)}
                  style={{ flex: 1.3 }}
                />
              </View>
            </Card>
          ))
        )}

        {checkoutDecided.length > 0 && (
          <Card style={styles.processedCard}>
            {checkoutDecided.slice(0, 8).map((req: any) => (
              <View key={req.id} style={styles.processedRow}>
                <View style={{ flex: 1, paddingRight: Spacing.sm }}>
                  <Text style={[styles.name, { color: theme.text }]}>{req.tenant_name}</Text>
                  <Text style={[styles.sub, { color: theme.textSecondary }]}>
                    {formatDate(req.check_out_date)} · {req.check_out_time}
                    {req.decided_at ? ` · decided ${formatDate(req.decided_at)}` : ''}
                  </Text>
                </View>
                <Badge label={req.status} status={req.status} size="sm" />
              </View>
            ))}
          </Card>
        )}
      </ScrollView>

      {/* Full-screen tenant review: every field + KYC docs + decrypted PAN */}
      <Modal
        visible={!!selectedReg}
        animationType="slide"
        onRequestClose={closeReview}
        presentationStyle="fullScreen"
      >
        {selectedReg && (
          <SafeAreaView style={[styles.modalSafe, { backgroundColor: theme.background }]}>
            <View style={[styles.modalHeader, { borderBottomColor: theme.border }]}>
              <TouchableOpacity onPress={closeReview} disabled={actionLoading}>
                <Text style={{ fontSize: 16, color: theme.textSecondary }}>✕ Close</Text>
              </TouchableOpacity>
              <Text style={[styles.modalHeaderTitle, { color: theme.text }]}>
                {canAct ? 'Tenant Review & Approval' : 'Tenant Registration'}
              </Text>
              <View style={{ width: 52 }} />
            </View>

            <ScrollView
              contentContainerStyle={styles.modalScroll}
              keyboardShouldPersistTaps="handled"
            >
              <Card style={styles.detailCard}>
                <View style={styles.detailHeader}>
                  <View style={{ flex: 1, paddingRight: Spacing.sm }}>
                    <Text style={[styles.detailName, { color: theme.text }]}>
                      {selectedReg.full_name}
                    </Text>
                    <Text style={[styles.detailSub, { color: theme.textSecondary }]}>
                      {selectedReg.category === 'student' ? '🎓 Student' : '💼 Employee'} ·
                      Submitted {formatDate(selectedReg.created_at)}
                    </Text>
                  </View>
                  <View style={{ alignItems: 'flex-end', gap: 4 }}>
                    <Badge label={selectedReg.category} size="sm" />
                    <Badge label={selectedReg.status} status={selectedReg.status} size="sm" />
                  </View>
                </View>

                <Text style={[styles.blockTitle, { color: theme.textSecondary }]}>
                  PERSONAL DETAILS
                </Text>
                <DetailRow label="Phone" value={selectedReg.phone} theme={theme} />
                <DetailRow
                  label="Date of birth"
                  value={selectedReg.date_of_birth ? formatDate(selectedReg.date_of_birth) : null}
                  theme={theme}
                />
                <DetailRow label="Permanent address" value={selectedReg.permanent_address} theme={theme} />
                <DetailRow label="Current address" value={selectedReg.current_address} theme={theme} />
                <DetailRow
                  label="Family contact"
                  value={
                    selectedReg.family_contact_name
                      ? `${selectedReg.family_contact_name}${
                          selectedReg.family_relation ? ` (${selectedReg.family_relation})` : ''
                        }`
                      : null
                  }
                  theme={theme}
                />
                <DetailRow
                  label="Family phone"
                  value={selectedReg.family_contact_phone}
                  theme={theme}
                />

                <Text style={[styles.blockTitle, { color: theme.textSecondary, marginTop: Spacing.md }]}>
                  {selectedReg.category === 'student' ? 'STUDENT DETAILS' : 'EMPLOYMENT DETAILS'}
                </Text>
                {selectedReg.category === 'student' ? (
                  <>
                    <DetailRow label="College / School" value={selectedReg.college_name} theme={theme} />
                    <DetailRow label="Roll number" value={selectedReg.roll_number} theme={theme} />
                    <DetailRow label="Course" value={selectedReg.course} theme={theme} />
                    <DetailRow label="Year of study" value={selectedReg.year_of_study} theme={theme} />
                  </>
                ) : (
                  <>
                    <DetailRow label="Company" value={selectedReg.company_name} theme={theme} />
                    <DetailRow label="Employee ID" value={selectedReg.employee_id} theme={theme} />
                    <DetailRow label="Designation" value={selectedReg.designation} theme={theme} />
                    <DetailRow label="Work email" value={selectedReg.work_email} theme={theme} />
                  </>
                )}

                <Text style={[styles.blockTitle, { color: theme.textSecondary, marginTop: Spacing.md }]}>
                  AADHAAR / ID
                </Text>
                {selectedReg.pan_encrypted ? (
                  <>
                    <View style={styles.panBox}>
                      <Text style={[styles.panValue, { color: decryptedPan ? theme.primary : theme.textSecondary }]}>
                        {decryptedPan ? decryptedPan : panError ? 'Could not decrypt' : 'Decrypting...'}
                      </Text>
                    </View>
                    {!!panError && <Text style={[styles.panHint, { color: theme.error }]}>{panError}</Text>}
                    {!panError && <Text style={[styles.panHint, { color: theme.textMuted }]}>Stored encrypted. Only the Super Admin can view it.</Text>}
                  </>
                ) : (
                  <Text style={[styles.panHint, { color: theme.textMuted }]}>PAN not collected (Aadhaar-only registration).</Text>
                )}
              </Card>

              <Text style={[styles.docHeading, { color: theme.text }]}>
                KYC DOCUMENTS (SECURE SIGNED LINKS)
              </Text>

              {docsLoading && (
                <View style={styles.docsLoading}>
                  <ActivityIndicator color={theme.primary} />
                  <Text style={[styles.docTitle, { color: theme.textSecondary, marginTop: 6 }]}>
                    Loading secure document links…
                  </Text>
                </View>
              )}

              {!docsLoading && !!docUrls.photo && (
                <View style={styles.docBox}>
                  <Text style={[styles.docTitle, { color: theme.textSecondary }]}>Passport Photo</Text>
                  <TouchableOpacity
                    activeOpacity={0.9}
                    onPress={() => Linking.openURL(docUrls.photo)}
                  >
                    <Image source={{ uri: docUrls.photo }} style={styles.photoImg} />
                  </TouchableOpacity>
                  <Text style={[styles.openHint, { color: theme.textMuted }]}>Tap to open full size</Text>
                </View>
              )}

              {!docsLoading && !!docUrls.addressProof && (
                <View style={styles.docBox}>
                  <Text style={[styles.docTitle, { color: theme.textSecondary }]}>
                    Address Proof{selectedReg.address_proof_type ? ` (${selectedReg.address_proof_type})` : ''}
                  </Text>
                  <TouchableOpacity
                    activeOpacity={0.9}
                    onPress={() => Linking.openURL(docUrls.addressProof)}
                  >
                    <Image source={{ uri: docUrls.addressProof }} style={styles.proofImg} />
                  </TouchableOpacity>
                  <Text style={[styles.openHint, { color: theme.textMuted }]}>Tap to open full size</Text>
                </View>
              )}

              {!docsLoading && !!docUrls.aadhaarFront && (
                <View style={styles.docBox}>
                  <Text style={[styles.docTitle, { color: theme.textSecondary }]}>Aadhaar Card (Front)</Text>
                  <TouchableOpacity
                    activeOpacity={0.9}
                    onPress={() => Linking.openURL(docUrls.aadhaarFront)}
                  >
                    <Image source={{ uri: docUrls.aadhaarFront }} style={styles.proofImg} />
                  </TouchableOpacity>
                  <Text style={[styles.openHint, { color: theme.textMuted }]}>Tap to open full size</Text>
                </View>
              )}

              {!docsLoading && !!docUrls.aadhaarBack && (
                <View style={styles.docBox}>
                  <Text style={[styles.docTitle, { color: theme.textSecondary }]}>Aadhaar Card (Back)</Text>
                  <TouchableOpacity
                    activeOpacity={0.9}
                    onPress={() => Linking.openURL(docUrls.aadhaarBack)}
                  >
                    <Image source={{ uri: docUrls.aadhaarBack }} style={styles.proofImg} />
                  </TouchableOpacity>
                  <Text style={[styles.openHint, { color: theme.textMuted }]}>Tap to open full size</Text>
                </View>
              )}

              {!docsLoading && !docUrls.photo && !docUrls.addressProof && !docUrls.aadhaarFront && !docUrls.aadhaarBack && (
                <View style={[styles.noDocsBox, { backgroundColor: theme.surfaceAlt }]}>
                  <Text style={[styles.docTitle, { color: theme.textSecondary }]}>
                    No KYC documents uploaded for this registration.
                  </Text>
                </View>
              )}

              {docErrors.map((message, index) => (
                <Text key={`${message}-${index}`} style={[styles.docError, { color: theme.error }]}>
                  ⚠️ {message}
                </Text>
              ))}

              {(!!selectedReg.verification_method || !!selectedReg.decision_reason) && (
                <Card style={styles.detailCard}>
                  <Text style={[styles.blockTitle, { color: theme.textSecondary }]}>
                    WARDEN / REVIEW NOTE
                  </Text>
                  <DetailRow
                    label="Verification"
                    value={selectedReg.verification_method || 'Not verified yet'}
                    theme={theme}
                  />
                  <DetailRow label="Note" value={selectedReg.decision_reason} theme={theme} />
                  {!!selectedReg.reviewed_at && (
                    <DetailRow
                      label="Reviewed"
                      value={formatDate(selectedReg.reviewed_at)}
                      theme={theme}
                    />
                  )}
                </Card>
              )}

              {canAct && (
                <>
                  <Text style={[styles.docHeading, { color: theme.text }]}>
                    ALLOT TO PROPERTY
                  </Text>
                  {properties.length === 0 ? (
                    <View style={[styles.warningBox, { backgroundColor: Colors.error + '15' }]}>
                      <Text style={[styles.warningText, { color: theme.error }]}>
                        No property found. Create a property in Owner → Rooms before approving tenants.
                      </Text>
                      <Button
                        title="Create Property →"
                        size="sm"
                        variant="secondary"
                        fullWidth={false}
                        onPress={() => {
                          closeReview();
                          router.push('/owner/rooms');
                        }}
                        style={{ marginTop: Spacing.sm }}
                      />
                    </View>
                  ) : (
                    <ScrollView horizontal style={styles.propertyPicker} showsHorizontalScrollIndicator={false}>
                      {properties.map((p: any) => (
                        <TouchableOpacity
                          key={p.id}
                          onPress={() => {
                            setSelectedPropertyId(p.id);
                            setReviewError('');
                          }}
                          style={[
                            styles.propertyChip,
                            {
                              borderColor:
                                selectedPropertyId === p.id ? theme.primary : theme.border,
                            },
                            selectedPropertyId === p.id && {
                              backgroundColor: theme.primary + '18',
                            },
                          ]}
                        >
                          <Text style={[styles.propertyChipText, { color: theme.text }]}>
                            {p.name}
                          </Text>
                        </TouchableOpacity>
                      ))}
                    </ScrollView>
                  )}

                  {!!reviewError && (
                    <View style={[styles.errorBox, { backgroundColor: Colors.error + '15', borderColor: Colors.error + '55' }]}>
                      <Text style={[styles.errorText, { color: theme.error }]}>{reviewError}</Text>
                    </View>
                  )}

                  <View style={styles.modalBtns}>
                    <Button
                      title="Reject"
                      variant="secondary"
                      disabled={actionLoading}
                      onPress={() => {
                        setRegRejectTarget(selectedReg);
                        setRegRejectReason('');
                        setRegRejectError('');
                        setSelectedReg(null);
                      }}
                      style={{ flex: 1, marginRight: Spacing.xs }}
                    />
                    <Button
                      title={actionLoading ? 'Approving…' : 'Approve & Activate'}
                      variant="primary"
                      isLoading={actionLoading}
                      disabled={actionLoading || properties.length === 0}
                      onPress={() => {
                        const propertyId =
                          selectedPropertyId ?? properties[0]?.id ?? null;
                        if (!propertyId) {
                          setReviewError(
                            'No property found. Create one in Owner → Rooms before approving.'
                          );
                          return;
                        }
                        setReviewError('');
                        approveOwnerMutation.mutate({
                          regId: selectedReg.id,
                          propertyId,
                        });
                      }}
                      style={{ flex: 1.5 }}
                    />
                  </View>
                </>
              )}

              {!canAct && (
                <Card style={styles.detailCard}>
                  <Text style={[styles.blockTitle, { color: theme.textSecondary }]}>
                    DECISION
                  </Text>
                  <DetailRow label="Status" value={selectedReg.status} theme={theme} />
                  <DetailRow label="Reason" value={selectedReg.decision_reason} theme={theme} />
                  <Text style={[styles.panHint, { color: theme.textMuted, textAlign: 'left', marginTop: Spacing.sm }]}>
                    This registration has already been decided. It is read-only.
                  </Text>
                </Card>
              )}
            </ScrollView>
          </SafeAreaView>
        )}
      </Modal>

      {/* Checkout approval — the deletion warning */}
      <ConfirmDialog
        visible={!!checkoutToApprove}
        title="⚠️ Approve & Delete Tenant Data?"
        message={
          `Approving will PERMANENTLY delete ${checkoutToApprove?.tenant_name ?? 'this tenant'}’s ` +
          `uploaded documents (photo, Aadhaar, address proof, PAN, avatar and complaint photos), ` +
          `registration record, invoices, payments and their login.\n\n` +
          `Their name, address, phone, family contact number and feedback are kept in ` +
          `Owner → Former Tenants.\n\n` +
          `Settle rent and deposit first. This cannot be undone.`
        }
        confirmLabel="Yes, Approve & Delete"
        cancelLabel="Cancel"
        variant="danger"
        onConfirm={() =>
          checkoutToApprove && approveCheckoutMutation.mutate(checkoutToApprove)
        }
        onCancel={() => setCheckoutToApprove(null)}
        isLoading={checkoutBusy}
      />

      {/* Checkout rejection — mandatory reason */}
      <Modal visible={!!rejectTarget} transparent animationType="slide">
        {rejectTarget && (
          <View style={[styles.modalOverlay, { backgroundColor: theme.overlay }]}>
            <View style={[styles.modalContent, { backgroundColor: theme.card }]}>
              <Text style={[styles.modalTitle, { color: theme.text }]}>
                Reject Checkout Request
              </Text>
              <Text style={[styles.modalSub, { color: theme.textSecondary }]}>
                {rejectTarget.tenant_name} · {formatDate(rejectTarget.check_out_date)} at{' '}
                {rejectTarget.check_out_time}
              </Text>

              <Input
                label="Reason for rejection"
                placeholder="Tell the tenant why this request cannot be approved"
                value={rejectReason}
                onChangeText={(v) => {
                  setRejectReason(v);
                  setRejectError('');
                }}
                error={rejectError}
                multiline
                numberOfLines={3}
                style={{ minHeight: 90, textAlignVertical: 'top' }}
                required
              />

              <View style={styles.modalBtns}>
                <Button
                  title="Cancel"
                  variant="secondary"
                  onPress={() => setRejectTarget(null)}
                  style={{ flex: 1, marginRight: Spacing.sm }}
                />
                <Button
                  title="Reject Request"
                  variant="danger"
                  onPress={() => {
                    if (!rejectReason.trim()) {
                      setRejectError('A rejection reason is required');
                      return;
                    }
                    rejectCheckoutMutation.mutate(rejectTarget);
                  }}
                  isLoading={checkoutBusy}
                  style={{ flex: 1 }}
                />
              </View>
            </View>
          </View>
        )}
      </Modal>

      {/* Registration rejection — mandatory reason */}
      <Modal visible={!!regRejectTarget} transparent animationType="slide">
        {regRejectTarget && (
          <View style={[styles.modalOverlay, { backgroundColor: theme.overlay }]}>
            <View style={[styles.modalContent, { backgroundColor: theme.card }]}>
              <Text style={[styles.modalTitle, { color: theme.text }]}>Reject Registration</Text>
              <Text style={[styles.modalSub, { color: theme.textSecondary }]}>
                {regRejectTarget.full_name} · {regRejectTarget.category?.toUpperCase()}
              </Text>
              <Input
                label="Reason for rejection"
                placeholder="Tell the tenant why this registration was not approved"
                value={regRejectReason}
                onChangeText={(v) => {
                  setRegRejectReason(v);
                  setRegRejectError('');
                }}
                error={regRejectError}
                multiline
                numberOfLines={3}
                style={{ minHeight: 90, textAlignVertical: 'top' }}
                required
              />
              <View style={styles.modalBtns}>
                <Button
                  title="Cancel"
                  variant="secondary"
                  onPress={() => setRegRejectTarget(null)}
                  style={{ flex: 1, marginRight: Spacing.sm }}
                />
                <Button
                  title="Reject Registration"
                  variant="danger"
                  onPress={() => {
                    if (regRejectReason.trim().length < 3) {
                      setRegRejectError('A rejection reason is required');
                      return;
                    }
                    rejectRegistrationMutation.mutate();
                  }}
                  isLoading={actionLoading}
                  style={{ flex: 1 }}
                />
              </View>
            </View>
          </View>
        )}
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  scroll: { padding: Spacing.base, paddingBottom: Spacing['3xl'] },
  banner: {
    marginHorizontal: Spacing.base,
    marginTop: Spacing.sm,
    padding: Spacing.md,
    borderRadius: BorderRadius.lg,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.sm,
  },
  bannerText: {
    flex: 1,
    fontFamily: Typography.fontFamily.medium,
    fontSize: Typography.size.sm,
    lineHeight: 19,
  },
  sectionHeading: {
    fontFamily: Typography.fontFamily.semiBold,
    fontSize: Typography.size.xs,
    letterSpacing: 1,
    marginBottom: Spacing.sm,
  },
  card: { marginBottom: Spacing.md, padding: Spacing.base },
  cardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  name: { fontFamily: Typography.fontFamily.bold, fontSize: Typography.size.base },
  sub: { fontFamily: Typography.fontFamily.regular, fontSize: Typography.size.xs, marginTop: 2 },
  date: { fontFamily: Typography.fontFamily.regular, fontSize: 10, marginTop: 2 },
  verifiedHint: { fontFamily: Typography.fontFamily.medium, fontSize: 10, marginTop: 3 },
  cardBottom: { marginTop: Spacing.sm, borderTopWidth: 1, paddingTop: Spacing.xs },
  reviewAction: { fontFamily: Typography.fontFamily.semiBold, fontSize: Typography.size.sm },
  reviewHint: { fontFamily: Typography.fontFamily.regular, fontSize: 10, marginTop: 2 },
  feedbackBox: { padding: Spacing.sm, borderRadius: BorderRadius.md, marginTop: Spacing.sm },
  feedbackLabel: {
    fontFamily: Typography.fontFamily.semiBold,
    fontSize: 9,
    letterSpacing: 1,
    marginBottom: 2,
  },
  feedback: {
    fontFamily: Typography.fontFamily.regular,
    fontSize: Typography.size.xs,
    lineHeight: 18,
    fontStyle: 'italic',
  },
  checkoutBtns: { flexDirection: 'row', marginTop: Spacing.sm },
  processedCard: { marginBottom: Spacing.xs, padding: Spacing.sm },
  processedRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  modalOverlay: { flex: 1, justifyContent: 'flex-end' },
  modalContent: {
    borderTopLeftRadius: BorderRadius['2xl'],
    borderTopRightRadius: BorderRadius['2xl'],
    padding: Spacing.xl,
  },
  modalTitle: { fontFamily: Typography.fontFamily.bold, fontSize: Typography.size.xl },
  modalSub: {
    fontFamily: Typography.fontFamily.regular,
    fontSize: Typography.size.xs,
    marginBottom: Spacing.base,
  },
  infoBox: { padding: Spacing.md, borderRadius: BorderRadius.lg, marginBottom: Spacing.base, gap: Spacing.xs },
  infoRow: { flexDirection: 'row', justifyContent: 'space-between' },
  iLabel: { fontFamily: Typography.fontFamily.regular, fontSize: Typography.size.xs },
  iVal: {
    fontFamily: Typography.fontFamily.medium,
    fontSize: Typography.size.xs,
    flex: 1,
    textAlign: 'right',
    marginLeft: Spacing.md,
  },
  iHint: {
    fontFamily: Typography.fontFamily.regular,
    fontSize: Typography.size.xs,
    marginTop: Spacing.xs,
    textAlign: 'right',
  },
  modalBtns: { flexDirection: 'row', marginTop: Spacing.sm },
  propertyPicker: { flexDirection: 'row', marginTop: Spacing.xs, marginBottom: Spacing.sm },
  propertyChip: {
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs,
    borderRadius: BorderRadius.lg,
    borderWidth: 1,
    marginRight: Spacing.xs,
  },
  propertyChipText: { fontFamily: Typography.fontFamily.medium, fontSize: Typography.size.xs },

  // Full-screen review
  modalSafe: { flex: 1 },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: Spacing.base,
    borderBottomWidth: 1,
  },
  modalHeaderTitle: { fontFamily: Typography.fontFamily.bold, fontSize: Typography.size.base },
  modalScroll: { padding: Spacing.base, paddingBottom: Spacing['3xl'] },
  detailCard: { padding: Spacing.base, marginBottom: Spacing.base },
  detailHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: Spacing.sm,
  },
  detailName: { fontFamily: Typography.fontFamily.bold, fontSize: Typography.size.lg },
  detailSub: { fontFamily: Typography.fontFamily.regular, fontSize: Typography.size.xs, marginTop: 2 },
  blockTitle: {
    fontFamily: Typography.fontFamily.semiBold,
    fontSize: 9,
    letterSpacing: 1,
    marginBottom: Spacing.xs,
  },
  detailRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 5, gap: Spacing.md },
  dLabel: { fontFamily: Typography.fontFamily.regular, fontSize: Typography.size.xs, flexShrink: 0 },
  dVal: {
    fontFamily: Typography.fontFamily.medium,
    fontSize: Typography.size.xs,
    textAlign: 'right',
    flex: 1,
  },
  panBox: {
    paddingVertical: Spacing.sm,
    paddingHorizontal: Spacing.md,
    borderRadius: BorderRadius.md,
    backgroundColor: '#00000010',
  },
  panValue: { fontFamily: Typography.fontFamily.bold, fontSize: Typography.size.base, letterSpacing: 1.5 },
  panHint: {
    fontFamily: Typography.fontFamily.regular,
    fontSize: 10,
    marginTop: 4,
    lineHeight: 15,
  },
  docHeading: {
    fontFamily: Typography.fontFamily.semiBold,
    fontSize: Typography.size.xs,
    letterSpacing: 1,
    marginBottom: Spacing.sm,
    marginTop: Spacing.sm,
  },
  docBox: { marginBottom: Spacing.base },
  docTitle: { fontFamily: Typography.fontFamily.medium, fontSize: Typography.size.xs, marginBottom: 4 },
  docsLoading: { alignItems: 'center', paddingVertical: Spacing.lg },
  photoImg: { width: 150, height: 150, borderRadius: BorderRadius.lg, backgroundColor: '#E2E8F0' },
  proofImg: {
    width: '100%',
    height: 220,
    borderRadius: BorderRadius.lg,
    resizeMode: 'contain',
    backgroundColor: '#E2E8F0',
  },
  openHint: { fontFamily: Typography.fontFamily.regular, fontSize: 9, marginTop: 3 },
  noDocsBox: { padding: Spacing.md, borderRadius: BorderRadius.lg, marginBottom: Spacing.sm },
  docError: { fontFamily: Typography.fontFamily.regular, fontSize: 10, marginBottom: 4 },
  warningBox: { padding: Spacing.md, borderRadius: BorderRadius.lg, marginBottom: Spacing.sm },
  warningText: { fontFamily: Typography.fontFamily.medium, fontSize: Typography.size.xs, lineHeight: 18 },
  errorBox: { padding: Spacing.md, borderRadius: BorderRadius.lg, borderWidth: 1, marginBottom: Spacing.sm },
  errorText: { fontFamily: Typography.fontFamily.medium, fontSize: Typography.size.xs, lineHeight: 18 },
});
