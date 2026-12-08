import React, { useState } from 'react';
import { View, StyleSheet, ScrollView, RefreshControl, Alert, TouchableOpacity, Modal } from 'react-native';
import Text from '../../src/components/ui/AppText';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Linking from 'expo-linking';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Colors, Typography, Spacing } from '../../src/constants/theme';
import { useThemeStore } from '../../src/stores/themeStore';
import { todayLocalISO, formatRelativeTime } from '../../src/utils/helpers';
import { Card } from '../../src/components/ui/Card';
import { Badge } from '../../src/components/ui/Badge';
import { Button } from '../../src/components/ui/Button';
import { Input } from '../../src/components/ui/Input';
import { ScreenHeader, EmptyState, LoadingView } from '../../src/components/ui';
import {
  getPresenceBoard,
  getActiveEmergencyAlerts,
  resolveEmergencyAlert,
} from '../../src/services/messaging';

export default function WardenPresenceScreen() {
  const { isDark } = useThemeStore();
  const theme = isDark ? Colors.dark : Colors.light;
  const queryClient = useQueryClient();
  const today = todayLocalISO();

  const [resolving, setResolving] = useState<any>(null);
  const [resolveNote, setResolveNote] = useState('');

  const { data, isLoading, refetch, isRefetching } = useQuery({
    queryKey: ['warden-presence-today', today],
    queryFn: async () => {
      const board = await getPresenceBoard();
      const alerts = await getActiveEmergencyAlerts();
      return { board, alerts };
    },
  });

  const resolveMutation = useMutation({
    mutationFn: () => resolveEmergencyAlert(resolving.id, resolveNote.trim() || undefined),
    onSuccess: () => {
      setResolving(null);
      setResolveNote('');
      Alert.alert('Alert resolved', 'The tenant has been notified.');
      queryClient.invalidateQueries({ queryKey: ['warden-presence-today'] });
    },
    onError: (err: any) => Alert.alert('Could not resolve', err?.message ?? 'Try again'),
  });

  if (isLoading) return <LoadingView message="Loading presence and alerts..." />;

  const board = data?.board || [];
  const alerts = data?.alerts || [];
  const presentCount = board.filter((t) => t.status === 'present').length;
  const absentCount = board.filter((t) => t.status === 'absent').length;
  const unmarked = Math.max(0, board.length - presentCount - absentCount);
  const activeAlerts = alerts.filter((a) => a.is_active);

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: theme.background }]}>
      <ScreenHeader
        title="Presence & Emergency"
        subtitle={`Today ${today} · ${presentCount} present · ${activeAlerts.length} active alert(s)`}
      />
      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={() => { refetch(); }} tintColor={theme.primary} />}
      >
        <View style={styles.statsRow}>
          <Card style={[styles.stat, { backgroundColor: isDark ? '#022C22' : '#ECFDF5' }]}>
            <Text style={[styles.statNum, { color: isDark ? '#34D399' : '#047857' }]}>{presentCount} 🟢</Text>
            <Text style={[styles.statLabel, { color: isDark ? '#34D399' : '#047857' }]}>Present</Text>
          </Card>
          <Card style={[styles.stat, { backgroundColor: isDark ? '#4C0519' : '#FFF1F2' }]}>
            <Text style={[styles.statNum, { color: isDark ? '#FB7185' : '#BE123C' }]}>{absentCount} 🔴</Text>
            <Text style={[styles.statLabel, { color: isDark ? '#FB7185' : '#BE123C' }]}>Not Present</Text>
          </Card>
          <Card style={[styles.stat, { backgroundColor: theme.surfaceAlt }]}>
            <Text style={[styles.statNum, { color: theme.text }]}>{unmarked} ⚪</Text>
            <Text style={[styles.statLabel, { color: theme.textSecondary }]}>Not Marked</Text>
          </Card>
        </View>

        <Text style={[styles.sectionTitle, { color: theme.text }]}>ACTIVE EMERGENCY ALERTS</Text>
        {activeAlerts.length === 0 ? (
          <EmptyState icon="✅" title="No Active Alerts" description="Emergency broadcasts appear here instantly with sender name, room and phone." />
        ) : (
          activeAlerts.map((a) => (
            <Card key={a.id} style={[styles.alertCard, { borderColor: Colors.error }]}>
              <View style={styles.alertTop}>
                <Text style={[styles.alertTitle, { color: theme.error }]}>🚨 {a.alert_type}</Text>
                <Badge label={a.severity?.toUpperCase() ?? 'HIGH'} status="rejected" size="sm" />
              </View>
              <Text style={[styles.name, { color: theme.text }]}>{a.sender_name || 'Unknown sender'}</Text>
              <Text style={[styles.meta, { color: theme.textSecondary }]}>
                Room {a.room_no || '?'}{a.bed_label ? `/${a.bed_label}` : ''} · {a.property_name || 'PG'}
              </Text>
              {!!a.sender_phone && (
                <TouchableOpacity onPress={() => Linking.openURL(`tel:${a.sender_phone}`)}>
                  <Text style={[styles.link, { color: theme.primary }]}>📞 Call {a.sender_phone}</Text>
                </TouchableOpacity>
              )}
              {!!a.description && <Text style={[styles.meta, { color: theme.text }]}>{a.description}</Text>}
              <Text style={[styles.meta, { color: theme.textMuted }]}>
                {formatRelativeTime(a.created_at)} · sent to {a.recipient_count} users
              </Text>
              <Button
                title="Mark Resolved"
                variant="danger"
                size="sm"
                onPress={() => { setResolving(a); setResolveNote(''); }}
                style={{ marginTop: Spacing.sm }}
              />
            </Card>
          ))
        )}

        <Text style={[styles.sectionTitle, { color: theme.text, marginTop: Spacing.lg }]}>TODAY&apos;S PRESENCE BOARD</Text>
        {board.length === 0 ? (
          <EmptyState icon="📋" title="No Tenants Yet" description="Tenants who mark themselves present/absent will appear here." />
        ) : (
          board.map((t) => (
            <Card key={t.tenant_id} style={styles.card}>
              <View style={styles.row}>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.name, { color: theme.text }]}>{t.full_name}</Text>
                  <Text style={[styles.meta, { color: theme.textSecondary }]}>
                    Room {t.room_no} · {t.marked_at ? `marked ${formatRelativeTime(t.marked_at)}` : 'not marked yet'}
                  </Text>
                </View>
                <Badge label={t.status} status={t.status === 'present' ? 'approved' : 'rejected'} size="sm" />
              </View>
            </Card>
          ))
        )}
      </ScrollView>

      <Modal visible={!!resolving} transparent animationType="slide">
        <View style={[styles.modalOverlay, { backgroundColor: theme.overlay }]}>
          <View style={[styles.modalContent, { backgroundColor: theme.card }]}>
            <Text style={[styles.modalTitle, { color: theme.text }]}>Resolve Emergency</Text>
            <Text style={[styles.modalSub, { color: theme.textSecondary }]}>
              {resolving?.alert_type} · {resolving?.sender_name} · Room {resolving?.room_no}
            </Text>
            <Input
              label="Resolution note (optional)"
              placeholder="What action was taken?"
              value={resolveNote}
              onChangeText={setResolveNote}
              multiline
              numberOfLines={3}
            />
            <View style={styles.modalBtns}>
              <Button title="Cancel" variant="secondary" onPress={() => setResolving(null)} style={{ flex: 1, marginRight: Spacing.sm }} />
              <Button
                title="Resolve"
                variant="primary"
                onPress={() => resolveMutation.mutate()}
                isLoading={resolveMutation.isPending}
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
  sectionTitle: { fontFamily: Typography.fontFamily.semiBold, fontSize: Typography.size.xs, letterSpacing: 1, marginBottom: Spacing.sm },
  statsRow: { flexDirection: 'row', gap: Spacing.sm, marginBottom: Spacing.base },
  stat: { flex: 1, padding: Spacing.md, alignItems: 'center' },
  statNum: { fontFamily: Typography.fontFamily.extraBold, fontSize: Typography.size.lg },
  statLabel: { fontFamily: Typography.fontFamily.medium, fontSize: Typography.size.xs, marginTop: 2 },
  alertCard: { padding: Spacing.base, marginBottom: Spacing.sm, borderWidth: 1 },
  alertTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: Spacing.xs },
  alertTitle: { fontFamily: Typography.fontFamily.bold, fontSize: Typography.size.base, flex: 1, marginRight: Spacing.sm },
  card: { padding: Spacing.md, marginBottom: Spacing.sm },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  name: { fontFamily: Typography.fontFamily.semiBold, fontSize: Typography.size.base },
  meta: { fontFamily: Typography.fontFamily.regular, fontSize: Typography.size.xs, marginTop: 2, lineHeight: 17 },
  link: { fontFamily: Typography.fontFamily.semiBold, fontSize: Typography.size.sm, marginTop: 4 },
  modalOverlay: { flex: 1, justifyContent: 'flex-end', backgroundColor: '#00000080' },
  modalContent: { borderTopLeftRadius: 22, borderTopRightRadius: 22, padding: Spacing.xl },
  modalTitle: { fontFamily: Typography.fontFamily.bold, fontSize: Typography.size.xl },
  modalSub: { fontFamily: Typography.fontFamily.regular, fontSize: Typography.size.sm, marginBottom: Spacing.base, lineHeight: 20 },
  modalBtns: { flexDirection: 'row', marginTop: Spacing.sm },
});
