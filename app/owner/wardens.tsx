import React, { useState } from 'react';
import { View, StyleSheet, ScrollView, TouchableOpacity, RefreshControl, Modal, Switch } from 'react-native';
import Text from '../../src/components/ui/AppText';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase, createIsolatedClient } from '../../src/lib/supabase';
import { Colors, Typography, Spacing, BorderRadius } from '../../src/constants/theme';
import { useThemeStore } from '../../src/stores/themeStore';
import { useAuthStore } from '../../src/stores/authStore';
import { formatDate, formatRelativeTime, friendlyDbError } from '../../src/utils/helpers';
import { Card } from '../../src/components/ui/Card';
import { Badge } from '../../src/components/ui/Badge';
import { Button } from '../../src/components/ui/Button';
import { Input } from '../../src/components/ui/Input';
import { ScreenHeader, EmptyState, LoadingView } from '../../src/components/ui';

type WardenMembership = {
  id: string;
  property_id: string;
  is_active: boolean;
  created_at: string;
  warden?: { id: string; email: string; full_name: string | null; phone: string | null; is_active: boolean } | null;
  property?: { name: string } | null;
};

type RecentItem = {
  id: string;
  title: string;
  detail: string;
  status: string;
  at: string;
};

const FEEDBACK_COLORS = { success: '#ECFDF5', error: '#FFF1F2' };
const FEEDBACK_TEXT = { success: '#047857', error: '#BE123C' };

export default function OwnerWardensScreen() {
  const { isDark } = useThemeStore();
  const theme = isDark ? Colors.dark : Colors.light;
  const { user } = useAuthStore();
  const queryClient = useQueryClient();

  const [addModalVisible, setAddModalVisible] = useState(false);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [phone, setPhone] = useState('');
  const [selectedPropertyId, setSelectedPropertyId] = useState<string | null>(null);
  const [actionLoading, setActionLoading] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Warden detail / edit state
  const [selected, setSelected] = useState<WardenMembership | null>(null);
  const [editName, setEditName] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editPropertyId, setEditPropertyId] = useState<string | null>(null);
  const [editActive, setEditActive] = useState(true);
  const [detailBusy, setDetailBusy] = useState(false);
  const [detailFeedback, setDetailFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const { data, isLoading, refetch, isRefetching } = useQuery({
    queryKey: ['owner-wardens-list'],
    queryFn: async () => {
      // Properties and memberships are independent — fetch in parallel. An
      // empty or failed memberships query must never be reported as "no property".
      // property_memberships has two FKs to profiles (user_id, assigned_by),
      // so the FK hint is REQUIRED — without it PostgREST returns an
      // ambiguous-relationship error and the whole screen fails to load.
      const [propertiesRes, membershipsRes] = await Promise.all([
        supabase.from('properties').select('id, name').order('created_at', { ascending: true }),
        supabase
          .from('property_memberships')
          .select(`
            *,
            warden:profiles!property_memberships_user_id_fkey(id, email, full_name, phone, is_active),
            property:properties!property_memberships_property_id_fkey(name)
          `)
          .eq('role', 'warden')
          .order('created_at', { ascending: false }),
      ]);
      if (propertiesRes.error) throw new Error(friendlyDbError(propertiesRes.error));
      const memberError = membershipsRes.error;
      return {
        memberships: (memberError ? [] : membershipsRes.data || []) as WardenMembership[],
        properties: propertiesRes.data || [],
        memberError: memberError ? friendlyDbError(memberError) : null,
      };
    },
  });

  const properties = data?.properties ?? [];
  // Default to the first property without calling setState in an effect.
  const effectivePropertyId = selectedPropertyId ?? properties[0]?.id ?? null;

  // Recent work by the selected warden, so the owner sees what they resolved.
  const selectedWardenId = selected?.warden?.id ?? null;
  const { data: recentActivity = [], isFetching: recentLoading } = useQuery({
    queryKey: ['owner-warden-recent', selectedWardenId],
    enabled: !!selectedWardenId,
    queryFn: async (): Promise<RecentItem[]> => {
      if (!selectedWardenId) return [];
      const [complaintsRes, requestsRes] = await Promise.all([
        supabase
          .from('complaints')
          .select('id, title, status, resolution_note, category, resolved_at, updated_at')
          .eq('resolved_by', selectedWardenId)
          .order('resolved_at', { ascending: false })
          .limit(10),
        supabase
          .from('tenant_requests')
          .select('id, title, status, decision_reason, category, updated_at')
          .eq('reviewer_id', selectedWardenId)
          .order('updated_at', { ascending: false })
          .limit(10),
      ]);

      const complaints: RecentItem[] = (complaintsRes.data || []).map((c: any) => ({
        id: `complaint-${c.id}`,
        title: c.title || 'Complaint',
        detail: c.resolution_note || c.category || 'Resolved complaint',
        status: c.status || 'resolved',
        at: c.resolved_at || c.updated_at,
      }));
      const requests: RecentItem[] = (requestsRes.data || []).map((r: any) => ({
        id: `request-${r.id}`,
        title: r.title || 'Tenant request',
        detail: r.decision_reason || r.category || 'Reviewed request',
        status: r.status || 'pending',
        at: r.updated_at,
      }));

      return [...complaints, ...requests]
        .filter((item) => !!item.at)
        .sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime())
        .slice(0, 8);
    },
  });

  const openWarden = (m: WardenMembership) => {
    setSelected(m);
    setEditName(m.warden?.full_name ?? '');
    setEditPhone(m.warden?.phone ?? '');
    setEditPropertyId(m.property_id);
    setEditActive(m.is_active);
    setDetailFeedback(null);
  };

  const closeWarden = () => {
    if (detailBusy) return;
    setSelected(null);
    setDetailFeedback(null);
  };

  const addWardenMutation = useMutation({
    mutationFn: async () => {
      if (!fullName.trim() || !email.trim() || !password.trim()) {
        throw new Error('Please fill all required fields');
      }

      // Check live properties at submit time — a stale query cache or a
      // failed memberships join must not block warden creation.
      const { data: liveProperties, error: liveError } = await supabase
        .from('properties')
        .select('id, name')
        .order('created_at', { ascending: true });
      if (liveError) throw new Error(friendlyDbError(liveError));
      const defaultProperty = effectivePropertyId || liveProperties?.[0]?.id || null;
      if (!defaultProperty) {
        const err: any = new Error('You need at least one property before adding a warden.');
        err.noProperty = true;
        throw err;
      }
      setActionLoading(true);

      // Create the auth account on an ISOLATED client: signUp() on the shared
      // client would swap the owner's session for the new warden's session.
      // Migration 004 always creates the profile as 'tenant', so the role is
      // promoted afterwards by the owner-only RPC (migration 005).
      const isolated = createIsolatedClient();
      const { data: authData, error: aError } = await isolated.auth.signUp({
        email: email.toLowerCase().trim(),
        password,
        options: {
          data: {
            full_name: fullName.trim(),
          },
        },
      });

      if (aError) throw new Error(friendlyDbError(aError));
      const wardenId = authData.user?.id;
      if (!wardenId) throw new Error('Failed to register warden user');

      const { error: promoteError } = await supabase.rpc('promote_to_warden', {
        target_user_id: wardenId,
        warden_name: fullName.trim(),
        warden_phone: phone.trim() || null,
      });
      if (promoteError) throw new Error(friendlyDbError(promoteError));

      const { error: memberError } = await supabase.from('property_memberships').insert({
        user_id: wardenId,
        property_id: defaultProperty,
        role: 'warden',
        assigned_by: user?.id,
        is_active: true,
      });
      if (memberError) throw new Error(friendlyDbError(memberError));

      // Invite: in-app push if the warden has the app, otherwise an email
      // invite. Password recovery is email-only — no SMS provider is used.
      const { sendNotification } = await import('../../src/services/messaging');
      await sendNotification({
        userId: wardenId,
        type: 'invite',
        title: '🛡️ Welcome to AVTAR PG Warden Portal',
        body: 'You have been assigned as a property warden. Open the app to start managing beds, approvals and dues.',
        data: { property_id: defaultProperty },
      });
      return { wardenId, invitedEmail: email.trim() };
    },
    onSuccess: async ({ invitedEmail }) => {
      setActionLoading(false);
      setAddModalVisible(false);
      const addedName = fullName.trim();
      setFullName('');
      setEmail('');
      setPassword('');
      setPhone('');
      setFeedback({
        type: 'success',
        text: `Warden added and invited. They can sign in with ${invitedEmail}.`,
      });
      queryClient.invalidateQueries({ queryKey: ['owner-wardens-list'] });
      try {
        const { notifyOwnerAction } = await import('../../src/services/messaging');
        const ownerEmail = (user as any)?.email ?? (await supabase.auth.getUser()).data.user?.email ?? null;
        await notifyOwnerAction({
          actorId: user?.id ?? '',
          ownerEmail,
          title: 'New warden added',
          body: `${addedName || invitedEmail} was added as a warden (${invitedEmail}).`,
          action: 'OWNER_ADD_WARDEN',
          tableName: 'property_memberships',
          data: { warden_email: invitedEmail, warden_name: addedName },
        });
      } catch { /* non-fatal */ }
    },
    onError: (err: any) => {
      setActionLoading(false);
      if (err.noProperty) {
        setFeedback({ type: 'error', text: 'Create a property first, then add a warden.' });
        return;
      }
      setFeedback({ type: 'error', text: err.message || 'Failed to add warden' });
    },
  });

  const updateWardenMutation = useMutation({
    mutationFn: async () => {
      if (!selected) throw new Error('No warden selected');
      const wardenId = selected.warden?.id;
      if (!wardenId) throw new Error('This warden account is missing its profile.');
      if (!editName.trim()) throw new Error('Warden name is required.');
      if (!editPropertyId) throw new Error('Please assign the warden to a property.');

      setDetailBusy(true);

      // Owner-only SECURITY DEFINER RPC updates the profile name/phone without
      // changing the role away from warden.
      const { error: promoteError } = await supabase.rpc('promote_to_warden', {
        target_user_id: wardenId,
        warden_name: editName.trim(),
        warden_phone: editPhone.trim() || null,
      });
      if (promoteError) throw new Error(friendlyDbError(promoteError));

      // Membership controls the assigned property and access (is_active).
      const { error: memberError } = await supabase
        .from('property_memberships')
        .update({ property_id: editPropertyId, is_active: editActive })
        .eq('id', selected.id);
      if (memberError) throw new Error(friendlyDbError(memberError));

      // Tell the warden their account changed.
      const { sendNotification } = await import('../../src/services/messaging');
      await sendNotification({
        userId: wardenId,
        type: 'notice',
        title: editActive ? '🛡️ Warden account updated' : '🛡️ Warden access paused',
        body: editActive
          ? 'Your warden profile and property assignment were updated by the owner.'
          : 'Your warden access has been paused by the owner. Contact the owner for details.',
        data: { membership_id: selected.id, property_id: editPropertyId },
      });
      return true;
    },
    onSuccess: async () => {
      const updatedName = editName.trim() || selected?.warden?.full_name || 'Warden';
      const wasActive = editActive;
      setDetailBusy(false);
      setDetailFeedback({ type: 'success', text: 'Warden details saved and the warden was notified.' });
      queryClient.invalidateQueries({ queryKey: ['owner-wardens-list'] });
      queryClient.invalidateQueries({ queryKey: ['owner-warden-recent'] });
      queryClient.invalidateQueries({ queryKey: ['owner-warden-activity'] });
      try {
        const { notifyOwnerAction } = await import('../../src/services/messaging');
        const ownerEmail = (user as any)?.email ?? (await supabase.auth.getUser()).data.user?.email ?? null;
        await notifyOwnerAction({
          actorId: user?.id ?? '',
          ownerEmail,
          title: 'Warden updated',
          body: `${updatedName}'s warden account was ${wasActive ? 'updated' : 'paused'} in the owner portal.`,
          action: 'OWNER_UPDATE_WARDEN',
          tableName: 'property_memberships',
          recordId: selected?.id ?? null,
          data: { warden_email: selected?.warden?.email ?? null, is_active: wasActive },
        });
      } catch { /* non-fatal */ }
    },
    onError: (err: any) => {
      setDetailBusy(false);
      setDetailFeedback({ type: 'error', text: err.message || 'Failed to update warden' });
    },
  });

  const notifyWardenMutation = useMutation({
    mutationFn: async () => {
      if (!selected?.warden?.id) throw new Error('This warden account is missing its profile.');
      setDetailBusy(true);
      const { sendNotification } = await import('../../src/services/messaging');
      const ok = await sendNotification({
        userId: selected.warden.id,
        type: 'notice',
        title: '🔔 Message from the owner',
        body: `Please review your warden dashboard for ${selected.property?.name || 'your property'}. Contact the owner if anything needs attention.`,
        data: { membership_id: selected.id },
      });
      if (!ok) throw new Error('Could not send the notification. Check the connection and try again.');
      return true;
    },
    onSuccess: () => {
      setDetailBusy(false);
      setDetailFeedback({ type: 'success', text: 'Notification sent to the warden.' });
    },
    onError: (err: any) => {
      setDetailBusy(false);
      setDetailFeedback({ type: 'error', text: err.message || 'Failed to notify warden' });
    },
  });

  if (isLoading) return <LoadingView message="Loading property wardens..." />;

  const { memberships = [] } = data || {};

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: theme.background }]}>
      <ScreenHeader
        title="Warden Management"
        subtitle="Manage property managers & authorizations"
        onRefresh={() => refetch()}
        refreshing={isRefetching}
        right={
          <Button
            title="+ Add"
            size="sm"
            fullWidth={false}
            onPress={() => {
              setFeedback(null);
              setAddModalVisible(true);
            }}
          />
        }
      />

      {feedback ? (
        <View style={[styles.feedback, { backgroundColor: FEEDBACK_COLORS[feedback.type] }]}>
          <Text style={[styles.feedbackText, { color: FEEDBACK_TEXT[feedback.type] }]}>{feedback.text}</Text>
          <TouchableOpacity onPress={() => setFeedback(null)} accessibilityLabel="Dismiss message">
            <Text style={[styles.feedbackClose, { color: FEEDBACK_TEXT[feedback.type] }]}>✕</Text>
          </TouchableOpacity>
        </View>
      ) : null}

      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={() => { refetch(); }} tintColor={theme.primary} />}
      >
        {memberships.length === 0 ? (
          <EmptyState
            icon="🛡️"
            title="No Wardens Assigned"
            description={properties.length
              ? 'Add wardens to delegate day-to-day operations like KYC reviews, check-ins, and dues collection.'
              : 'Create a property first, then add wardens to manage it.'}
            action={{
              label: properties.length ? 'Add First Warden' : 'Create Property',
              onPress: () => (properties.length ? setAddModalVisible(true) : router.push('/owner/rooms')),
            }}
          />
        ) : (
          memberships.map((m: WardenMembership) => (
            <TouchableOpacity key={m.id} activeOpacity={0.8} onPress={() => openWarden(m)}>
              <Card style={styles.card}>
                <View style={styles.cardTop}>
                  <View style={[styles.avatar, { backgroundColor: Colors.primaryLight }]}>
                    <Text style={{ fontSize: 20 }}>🛡️</Text>
                  </View>
                  <View style={{ flex: 1, marginLeft: Spacing.sm }}>
                    <Text style={[styles.name, { color: theme.text }]}>
                      {m.warden?.full_name || 'Assigned Warden'}
                    </Text>
                    <Text style={[styles.email, { color: theme.textSecondary }]}>
                      {m.warden?.email} {m.warden?.phone ? `· ${m.warden.phone}` : ''}
                    </Text>
                    <Text style={[styles.prop, { color: theme.primary }]}>
                      📍 Assigned: {m.property?.name || 'Main Property'}
                    </Text>
                  </View>
                  <Badge
                    label={m.is_active ? 'Active' : 'Inactive'}
                    status={m.is_active ? 'active' : 'inactive'}
                    size="sm"
                  />
                </View>

                <View style={[styles.cardFooter, { borderTopColor: theme.border }]}>
                  <Text style={[styles.assignedDate, { color: theme.textMuted }]}>
                    Assigned on {formatDate(m.created_at)}
                  </Text>
                  <Text style={[styles.manageLink, { color: theme.primary }]}>Manage →</Text>
                </View>
              </Card>
            </TouchableOpacity>
          ))
        )}
      </ScrollView>

      {/* Add Warden Modal */}
      <Modal visible={addModalVisible} transparent animationType="slide">
        <View style={[styles.modalOverlay, { backgroundColor: theme.overlay }]}>
          <View style={[styles.modalContent, { backgroundColor: theme.card }]}>
            <Text style={[styles.modalTitle, { color: theme.text }]}>Add New Property Warden</Text>
            <Text style={[styles.modalSub, { color: theme.textSecondary }]}>
              The warden will be granted access to review tenants, manage beds, and log dues.
            </Text>

            <Input
              label="Full Name"
              placeholder="e.g. Ramesh Kumar"
              value={fullName}
              onChangeText={setFullName}
              required
            />
            <Input
              label="Email Address (Login ID)"
              placeholder="warden@avtarpg.com"
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoCapitalize="none"
              required
            />
            <Input
              label="Temporary Password"
              placeholder="Minimum 8 characters"
              value={password}
              onChangeText={setPassword}
              isPassword
              required
            />
            <Input
              label="Phone Number (optional)"
              placeholder="Contact number for records"
              value={phone}
              onChangeText={setPhone}
              keyboardType="phone-pad"
            />

            <Text style={[styles.fieldLabel, { color: theme.text }]}>Assign to Property *</Text>
            {properties.length ? (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.propertyRow}>
                {properties.map((p: any) => (
                  <TouchableOpacity
                    key={p.id}
                    onPress={() => setSelectedPropertyId(p.id)}
                    style={[
                      styles.propertyChip,
                      {
                        borderColor: effectivePropertyId === p.id ? theme.primary : theme.border,
                        backgroundColor: effectivePropertyId === p.id ? theme.primary : 'transparent',
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.propertyChipText,
                        { color: effectivePropertyId === p.id ? '#FFFFFF' : theme.text },
                      ]}
                    >
                      📍 {p.name}
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            ) : (
              <TouchableOpacity onPress={() => router.push('/owner/rooms')}>
                <Text style={[styles.linkText, { color: theme.primary }]}>
                  No property yet — tap here to create one
                </Text>
              </TouchableOpacity>
            )}

            <View style={styles.modalBtns}>
              <Button
                title="Cancel"
                variant="secondary"
                onPress={() => setAddModalVisible(false)}
                style={{ flex: 1, marginRight: Spacing.sm }}
              />
              <Button
                title="Create Warden"
                variant="primary"
                onPress={() => addWardenMutation.mutate()}
                isLoading={actionLoading}
                style={{ flex: 1 }}
              />
            </View>
          </View>
        </View>
      </Modal>

      {/* Warden detail / management modal */}
      <Modal visible={!!selected} transparent animationType="slide" onRequestClose={closeWarden}>
        <View style={[styles.modalOverlay, { backgroundColor: theme.overlay }]}>
          <View style={[styles.detailSheet, { backgroundColor: theme.card }]}>
            <View style={[styles.detailHeader, { borderBottomColor: theme.border }]}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.modalTitle, { color: theme.text }]}>
                  {selected?.warden?.full_name || 'Warden Profile'}
                </Text>
                <Text style={[styles.modalSub, { color: theme.textSecondary, marginBottom: 0 }]}>
                  {selected?.warden?.email}
                </Text>
              </View>
              <TouchableOpacity onPress={closeWarden} style={styles.closeBtn} accessibilityLabel="Close">
                <Text style={[styles.closeIcon, { color: theme.textSecondary }]}>✕</Text>
              </TouchableOpacity>
            </View>

            <ScrollView contentContainerStyle={styles.detailBody} keyboardShouldPersistTaps="handled">
              {detailFeedback ? (
                <View style={[styles.feedback, { backgroundColor: FEEDBACK_COLORS[detailFeedback.type], marginHorizontal: 0, marginTop: 0 }]}>
                  <Text style={[styles.feedbackText, { color: FEEDBACK_TEXT[detailFeedback.type] }]}>
                    {detailFeedback.text}
                  </Text>
                </View>
              ) : null}

              <Text style={[styles.sectionLabel, { color: theme.textSecondary }]}>PROFILE</Text>
              <Input
                label="Warden Name"
                placeholder="Full name"
                value={editName}
                onChangeText={setEditName}
                required
              />
              <Input
                label="Phone Number"
                placeholder="Contact number"
                value={editPhone}
                onChangeText={setEditPhone}
                keyboardType="phone-pad"
              />

              <Text style={[styles.sectionLabel, { color: theme.textSecondary, marginTop: Spacing.md }]}>ACCESS</Text>
              <Text style={[styles.fieldLabel, { color: theme.text }]}>Assigned Property</Text>
              {properties.length ? (
                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.propertyRow}>
                  {properties.map((p: any) => (
                    <TouchableOpacity
                      key={p.id}
                      onPress={() => setEditPropertyId(p.id)}
                      style={[
                        styles.propertyChip,
                        {
                          borderColor: editPropertyId === p.id ? theme.primary : theme.border,
                          backgroundColor: editPropertyId === p.id ? theme.primary : 'transparent',
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.propertyChipText,
                          { color: editPropertyId === p.id ? '#FFFFFF' : theme.text },
                        ]}
                      >
                        📍 {p.name}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              ) : (
                <Text style={[styles.metaText, { color: theme.textSecondary }]}>No properties available.</Text>
              )}

              <View style={[styles.toggleRow, { borderColor: theme.border, backgroundColor: theme.surfaceAlt }]}>
                <View style={{ flex: 1, paddingRight: Spacing.sm }}>
                  <Text style={[styles.toggleTitle, { color: theme.text }]}>Active access</Text>
                  <Text style={[styles.toggleHint, { color: theme.textSecondary }]}>
                    {editActive
                      ? 'Warden can sign in and manage this property.'
                      : 'Warden access is paused; they cannot manage the property.'}
                  </Text>
                </View>
                <Switch
                  value={editActive}
                  onValueChange={setEditActive}
                  trackColor={{ false: theme.border, true: Colors.primary }}
                  thumbColor="#FFFFFF"
                />
              </View>

              <Text style={[styles.sectionLabel, { color: theme.textSecondary, marginTop: Spacing.md }]}>
                RECENT WORK RESOLVED
              </Text>
              {recentLoading ? (
                <Text style={[styles.metaText, { color: theme.textSecondary }]}>Loading recent activity…</Text>
              ) : recentActivity.length === 0 ? (
                <Text style={[styles.metaText, { color: theme.textSecondary }]}>
                  No complaints or requests resolved by this warden yet.
                </Text>
              ) : (
                recentActivity.map((item) => (
                  <View key={item.id} style={[styles.recentItem, { borderColor: theme.border }]}>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.recentTitle, { color: theme.text }]} numberOfLines={1}>
                        {item.title}
                      </Text>
                      <Text style={[styles.recentDetail, { color: theme.textSecondary }]} numberOfLines={2}>
                        {item.detail}
                      </Text>
                      {item.at ? (
                        <Text style={[styles.recentTime, { color: theme.textMuted }]}>
                          {formatDate(item.at)} · {formatRelativeTime(item.at)}
                        </Text>
                      ) : null}
                    </View>
                    <Badge label={item.status} status={item.status} size="sm" />
                  </View>
                ))
              )}

              <TouchableOpacity
                onPress={() => {
                  closeWarden();
                  router.push('/owner/activity');
                }}
                style={styles.activityLink}
              >
                <Text style={[styles.linkText, { color: theme.primary }]}>View full warden activity →</Text>
              </TouchableOpacity>

              <View style={styles.modalBtns}>
                <Button
                  title="Notify"
                  variant="secondary"
                  onPress={() => notifyWardenMutation.mutate()}
                  disabled={detailBusy}
                  style={{ flex: 1, marginRight: Spacing.sm }}
                />
                <Button
                  title="Save Changes"
                  variant="primary"
                  onPress={() => updateWardenMutation.mutate()}
                  isLoading={detailBusy}
                  style={{ flex: 1.4 }}
                />
              </View>
            </ScrollView>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  scroll: { padding: Spacing.base, paddingBottom: Spacing['3xl'] },
  feedback: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: Spacing.base,
    marginTop: Spacing.sm,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: BorderRadius.md,
  },
  feedbackText: { flex: 1, fontFamily: Typography.fontFamily.medium, fontSize: Typography.size.sm },
  feedbackClose: { fontFamily: Typography.fontFamily.bold, fontSize: Typography.size.base, paddingLeft: Spacing.sm },
  card: { marginBottom: Spacing.md, padding: Spacing.base },
  cardTop: { flexDirection: 'row', alignItems: 'center' },
  avatar: { width: 44, height: 44, borderRadius: 22, justifyContent: 'center', alignItems: 'center' },
  name: { fontFamily: Typography.fontFamily.bold, fontSize: Typography.size.base },
  email: { fontFamily: Typography.fontFamily.regular, fontSize: Typography.size.xs, marginTop: 2 },
  prop: { fontFamily: Typography.fontFamily.medium, fontSize: Typography.size.xs, marginTop: 4 },
  cardFooter: {
    borderTopWidth: 1,
    marginTop: Spacing.sm,
    paddingTop: Spacing.xs,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  assignedDate: { fontFamily: Typography.fontFamily.regular, fontSize: 10 },
  manageLink: { fontFamily: Typography.fontFamily.semiBold, fontSize: Typography.size.xs },
  modalOverlay: { flex: 1, justifyContent: 'flex-end' },
  modalContent: { borderTopLeftRadius: BorderRadius['2xl'], borderTopRightRadius: BorderRadius['2xl'], padding: Spacing.xl },
  detailSheet: {
    maxHeight: '92%',
    borderTopLeftRadius: BorderRadius['2xl'],
    borderTopRightRadius: BorderRadius['2xl'],
  },
  detailHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: Spacing.xl,
    paddingBottom: Spacing.md,
    borderBottomWidth: 1,
  },
  detailBody: { padding: Spacing.xl, paddingTop: Spacing.md, paddingBottom: Spacing['2xl'] },
  closeBtn: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  closeIcon: { fontSize: 20, fontFamily: Typography.fontFamily.bold },
  sectionLabel: {
    fontFamily: Typography.fontFamily.semiBold,
    fontSize: 10,
    letterSpacing: 0.8,
    marginBottom: Spacing.sm,
  },
  modalTitle: { fontFamily: Typography.fontFamily.bold, fontSize: Typography.size.xl },
  modalSub: { fontFamily: Typography.fontFamily.regular, fontSize: Typography.size.xs, marginBottom: Spacing.base, lineHeight: 18 },
  fieldLabel: { fontFamily: Typography.fontFamily.medium, fontSize: Typography.size.sm, marginTop: Spacing.sm, marginBottom: Spacing.xs },
  propertyRow: { flexGrow: 0, marginBottom: Spacing.xs },
  propertyChip: { borderWidth: 1, borderRadius: BorderRadius.lg, paddingVertical: Spacing.sm, paddingHorizontal: Spacing.md, marginRight: Spacing.sm },
  propertyChipText: { fontFamily: Typography.fontFamily.medium, fontSize: Typography.size.sm },
  linkText: { fontFamily: Typography.fontFamily.medium, fontSize: Typography.size.sm, paddingVertical: Spacing.sm },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: BorderRadius.lg,
    padding: Spacing.md,
    marginTop: Spacing.md,
  },
  toggleTitle: { fontFamily: Typography.fontFamily.semiBold, fontSize: Typography.size.sm },
  toggleHint: { fontFamily: Typography.fontFamily.regular, fontSize: Typography.size.xs, marginTop: 2, lineHeight: 16 },
  metaText: { fontFamily: Typography.fontFamily.regular, fontSize: Typography.size.xs, lineHeight: 18 },
  recentItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.sm,
    borderWidth: 1,
    borderRadius: BorderRadius.md,
    padding: Spacing.sm,
    marginBottom: Spacing.sm,
  },
  recentTitle: { fontFamily: Typography.fontFamily.semiBold, fontSize: Typography.size.sm },
  recentDetail: { fontFamily: Typography.fontFamily.regular, fontSize: Typography.size.xs, marginTop: 2 },
  recentTime: { fontFamily: Typography.fontFamily.regular, fontSize: 10, marginTop: 3 },
  activityLink: { alignItems: 'center', marginTop: Spacing.xs },
  modalBtns: { flexDirection: 'row', marginTop: Spacing.base },
});
