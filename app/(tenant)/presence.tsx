import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, RefreshControl, Alert, Modal, TouchableOpacity } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import * as Linking from 'expo-linking';
import { supabase } from '../../src/lib/supabase';
import { Colors, Typography, Spacing, BorderRadius } from '../../src/constants/theme';
import { useThemeStore } from '../../src/stores/themeStore';
import { useAuthStore } from '../../src/stores/authStore';
import { todayLocalISO, formatRelativeTime } from '../../src/utils/helpers';
import { Card } from '../../src/components/ui/Card';
import { Badge } from '../../src/components/ui/Badge';
import { Button } from '../../src/components/ui/Button';
import { Input } from '../../src/components/ui/Input';
import { ScreenHeader, EmptyState, LoadingView } from '../../src/components/ui';
import {
  markPresence,
  sendEmergencyAlert,
  getActiveEmergencyAlerts,
} from '../../src/services/messaging';

const EMERGENCY_TYPES = [
  'Medical emergency',
  'Locked door at night',
  'Unusual activity in PG',
  'Safety concern',
  'Fire or smoke',
  'Other emergency',
];

export default function TenantPresenceScreen() {
  const { isDark } = useThemeStore();
  const theme = isDark ? Colors.dark : Colors.light;
  const { user } = useAuthStore();
  const queryClient = useQueryClient();

  const [emergencyVisible, setEmergencyVisible] = useState(false);
  const [emergencyType, setEmergencyType] = useState(EMERGENCY_TYPES[0]);
  const [emergencyDetail, setEmergencyDetail] = useState('');
  const today = todayLocalISO();

  const { data, isLoading, refetch, isRefetching } = useQuery({
    queryKey: ['tenant-presence', today, user?.id],
    queryFn: async () => {
      const { data: tenant } = await supabase
        .from('tenants')
        .select('id, property_id, current_tenancy:tenancies!inner(room_id, bed_id, status)')
        .eq('user_id', user?.id ?? '')
        .eq('tenancies.status', 'active')
        .maybeSingle();

      const tenancy = (tenant as any)?.current_tenancy?.[0];
      const tenantId = (tenant as any)?.id;
      const roomId = tenancy?.room_id;
      const propertyId = (tenant as any)?.property_id;

      const { data: mine } = await supabase
        .from('daily_presence')
        .select('*')
        .eq('tenant_id', tenantId ?? '')
        .eq('presence_date', today)
        .maybeSingle();

      let roommates: any[] = [];
      if (roomId) {
        const { data: roomTenancies } = await supabase
          .from('tenancies')
          .select('tenant_id')
          .eq('room_id', roomId)
          .eq('status', 'active');
        const ids = (roomTenancies || []).map((t: any) => t.tenant_id).filter((id: string) => id !== tenantId);
        if (ids.length) {
          const { data: mates } = await supabase.from('tenants').select('id, full_name').in('id', ids);
          const { data: presence } = await supabase
            .from('daily_presence')
            .select('*')
            .eq('presence_date', today);
          const byTenant = new Map(((presence as any[]) || []).map((p: any) => [p.tenant_id, p]));
          roommates = (mates || []).map((m: any) => ({ ...m, presence: byTenant.get(m.id) ?? null }));
        }
      }

      const alerts = await getActiveEmergencyAlerts();
      return { tenantId, propertyId, roomId, mine: mine ?? null, roommates, alerts };
    },
    enabled: !!user,
  });

  const presenceMutation = useMutation({
    mutationFn: (status: 'present' | 'absent') => markPresence(status),
    onSuccess: (_, status) => {
      Alert.alert(
        status === 'present' ? 'Marked Present ✅' : 'Marked Absent 🔴',
        `Today (${today}) is ${status}. The owner and warden were notified live.`
      );
      queryClient.invalidateQueries({ queryKey: ['tenant-presence'] });
    },
    onError: (err: any) => Alert.alert('Save Failed', err?.message ?? 'Could not save presence'),
  });

  const emergencyMutation = useMutation({
    mutationFn: () =>
      sendEmergencyAlert({
        alertType: emergencyType,
        description: emergencyDetail.trim() || undefined,
        severity: emergencyType === 'Medical emergency' || emergencyType === 'Fire or smoke' ? 'critical' : 'high',
      }),
    onSuccess: () => {
      setEmergencyVisible(false);
      setEmergencyDetail('');
      Alert.alert(
        'Emergency sent 🚨',
        'Your name, room, bed and phone number were broadcast to every owner, warden and tenant.'
      );
      queryClient.invalidateQueries({ queryKey: ['tenant-presence'] });
    },
    onError: (err: any) => Alert.alert('Send Failed', err?.message ?? 'Could not send emergency alert'),
  });

  if (isLoading) return <LoadingView message="Loading presence..." />;

  const myStatus = (data?.mine as any)?.status ?? null;
  const roommates = data?.roommates || [];
  const alerts = data?.alerts || [];

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: theme.background }]}>
      <ScreenHeader title="Presence & Safety" subtitle={`Today ${today} · live alerts to all users`} />
      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={() => { refetch(); }} tintColor={theme.primary} />}
      >
        <Card style={[styles.card, { borderColor: myStatus === 'present' ? Colors.success : myStatus === 'absent' ? Colors.error : theme.border }]}>
          <Text style={[styles.sectionTitle, { color: theme.text }]}>MY TODAY STATUS</Text>
          <Text style={[styles.bigStatus, { color: myStatus === 'present' ? Colors.success : myStatus === 'absent' ? Colors.error : theme.textSecondary }]}>
            {myStatus === 'present' ? '🟢 Present in PG' : myStatus === 'absent' ? '🔴 Not Present' : '⚪ Not Marked'}
          </Text>
          <View style={styles.btnRow}>
            <Button
              title="🟢 I'm Present"
              variant={myStatus === 'present' ? 'success' : 'secondary'}
              onPress={() => presenceMutation.mutate('present')}
              isLoading={presenceMutation.isPending}
              style={{ flex: 1, marginRight: Spacing.sm }}
            />
            <Button
              title="🔴 Not Present"
              variant={myStatus === 'absent' ? 'danger' : 'secondary'}
              onPress={() => presenceMutation.mutate('absent')}
              isLoading={presenceMutation.isPending}
              style={{ flex: 1 }}
            />
          </View>
          <Text style={[styles.hint, { color: theme.textSecondary }]}>
            Your room number is included in the notification sent to the owner and warden.
          </Text>
        </Card>

        <Card style={styles.card}>
          <Text style={[styles.sectionTitle, { color: theme.text }]}>ROOMMATES TODAY</Text>
          {roommates.length === 0 ? (
            <Text style={[styles.hint, { color: theme.textSecondary }]}>No roommates share your room right now.</Text>
          ) : (
            roommates.map((m: any) => (
              <View key={m.id} style={[styles.roommateRow, { borderTopColor: theme.border }]}>
                <Text style={[styles.roommateName, { color: theme.text }]}>{m.full_name}</Text>
                <Badge label={m.presence?.status ?? 'not marked'} status={m.presence?.status === 'present' ? 'approved' : m.presence?.status === 'absent' ? 'rejected' : 'draft'} size="sm" />
              </View>
            ))
          )}
        </Card>

        <Card style={[styles.card, { borderColor: Colors.error + '60' }]}>
          <Text style={[styles.sectionTitle, { color: theme.error }]}>🚨 EMERGENCY BROADCAST</Text>
          <Text style={[styles.hint, { color: theme.textSecondary }]}>
            Sends your name, room, bed and phone number instantly to every owner, warden and tenant. Use only for real emergencies.
          </Text>
          <Button
            title="🚨 Send Emergency Alert"
            variant="danger"
            onPress={() => setEmergencyVisible(true)}
            style={{ marginTop: Spacing.sm }}
          />
        </Card>

        <Text style={[styles.sectionTitle, { color: theme.text, marginTop: Spacing.sm }]}>LIVE EMERGENCY ALERTS</Text>
        {alerts.length === 0 ? (
          <EmptyState icon="✅" title="No Active Alerts" description="Emergency broadcasts from any user will appear here live." />
        ) : (
          alerts.map((a) => (
            <Card key={a.id} style={[styles.card, { borderColor: a.is_active ? Colors.error : theme.border }]}>
              <View style={styles.alertTop}>
                <Text style={[styles.alertTitle, { color: a.is_active ? theme.error : theme.text }]}>
                  🚨 {a.alert_type}
                </Text>
                <Badge label={a.is_active ? 'active' : 'resolved'} status={a.is_active ? 'rejected' : 'approved'} size="sm" />
              </View>
              <Text style={[styles.meta, { color: theme.text }]}>
                {a.sender_name || 'Unknown'} · Room {a.room_no || '?'}{a.bed_label ? `/${a.bed_label}` : ''}
              </Text>
              {!!a.sender_phone && (
                <TouchableOpacity onPress={() => Linking.openURL(`tel:${a.sender_phone}`)}>
                  <Text style={[styles.link, { color: theme.primary }]}>📞 {a.sender_phone}</Text>
                </TouchableOpacity>
              )}
              {!!a.description && <Text style={[styles.hint, { color: theme.textSecondary }]}>{a.description}</Text>}
              <Text style={[styles.meta, { color: theme.textMuted }]}>
                {formatRelativeTime(a.created_at)} · broadcast to {a.recipient_count} users
              </Text>
            </Card>
          ))
        )}
      </ScrollView>

      <Modal visible={emergencyVisible} transparent animationType="slide">
        <View style={[styles.modalOverlay, { backgroundColor: theme.overlay }]}>
          <View style={[styles.modalContent, { backgroundColor: theme.card }]}>
            <Text style={[styles.modalTitle, { color: theme.text }]}>Send Emergency Alert</Text>
            <Text style={[styles.modalSub, { color: theme.textSecondary }]}>
              Your name, room, bed and phone number are shared with every user in the PG.
            </Text>
            {EMERGENCY_TYPES.map((reason) => (
              <Button
                key={reason}
                title={emergencyType === reason ? `✓ ${reason}` : reason}
                variant={emergencyType === reason ? 'danger' : 'secondary'}
                onPress={() => setEmergencyType(reason)}
                style={{ marginBottom: Spacing.xs }}
              />
            ))}
            <Input
              label="Extra details (optional)"
              placeholder="What is happening? Where exactly?"
              value={emergencyDetail}
              onChangeText={setEmergencyDetail}
              multiline
              numberOfLines={3}
            />
            <View style={styles.modalBtns}>
              <Button title="Cancel" variant="secondary" onPress={() => setEmergencyVisible(false)} style={{ flex: 1, marginRight: Spacing.sm }} />
              <Button
                title="🚨 Send Now"
                variant="danger"
                onPress={() => emergencyMutation.mutate()}
                isLoading={emergencyMutation.isPending}
                style={{ flex: 1 }}
              />
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  scroll: { padding: Spacing.base, paddingBottom: Spacing['3xl'] },
  card: { padding: Spacing.base, marginBottom: Spacing.base, borderWidth: 1 },
  sectionTitle: { fontFamily: Typography.fontFamily.semiBold, fontSize: Typography.size.xs, letterSpacing: 1, marginBottom: Spacing.sm },
  bigStatus: { fontFamily: Typography.fontFamily.bold, fontSize: Typography.size.xl, marginBottom: Spacing.md },
  btnRow: { flexDirection: 'row' },
  roommateRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: Spacing.sm, borderTopWidth: 1 },
  roommateName: { fontFamily: Typography.fontFamily.medium, fontSize: Typography.size.base },
  hint: { fontFamily: Typography.fontFamily.regular, fontSize: Typography.size.sm, lineHeight: 20, marginTop: Spacing.sm },
  meta: { fontFamily: Typography.fontFamily.regular, fontSize: Typography.size.xs, marginTop: 3 },
  link: { fontFamily: Typography.fontFamily.semiBold, fontSize: Typography.size.sm, marginTop: 4 },
  alertTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  alertTitle: { fontFamily: Typography.fontFamily.bold, fontSize: Typography.size.base, flex: 1, marginRight: Spacing.sm },
  modalOverlay: { flex: 1, justifyContent: 'flex-end' },
  modalContent: { borderTopLeftRadius: BorderRadius['2xl'], borderTopRightRadius: BorderRadius['2xl'], padding: Spacing.xl, maxHeight: '90%' },
  modalTitle: { fontFamily: Typography.fontFamily.bold, fontSize: Typography.size.xl },
  modalSub: { fontFamily: Typography.fontFamily.regular, fontSize: Typography.size.sm, marginBottom: Spacing.base, lineHeight: 20 },
  modalBtns: { flexDirection: 'row', marginTop: Spacing.sm },
});
