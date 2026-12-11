import React, { useState } from 'react';
import { View, StyleSheet, ScrollView, RefreshControl, Alert, TouchableOpacity } from 'react-native';
import Text from '../../src/components/ui/AppText';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Linking from 'expo-linking';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Colors, Typography, Spacing } from '../../src/constants/theme';
import { useThemeStore } from '../../src/stores/themeStore';
import { formatRelativeTime } from '../../src/utils/helpers';
import { Card } from '../../src/components/ui/Card';
import { Badge } from '../../src/components/ui/Badge';
import { Button } from '../../src/components/ui/Button';
import { ScreenHeader, EmptyState, LoadingView } from '../../src/components/ui';
import { getActiveEmergencyAlerts, resolveEmergencyAlert } from '../../src/services/messaging';
import { useAuthStore } from '../../src/stores/authStore';
import { supabase } from '../../src/lib/supabase';

export default function OwnerEmergencyScreen() {
  const { isDark } = useThemeStore();
  const theme = isDark ? Colors.dark : Colors.light;
  const { user } = useAuthStore();
  const queryClient = useQueryClient();
  const [busyId, setBusyId] = useState<string | null>(null);

  const { data = [], isLoading, refetch, isRefetching } = useQuery({
    queryKey: ['owner-emergency-alerts'],
    queryFn: getActiveEmergencyAlerts,
  });

  const resolveMutation = useMutation({
    mutationFn: async (id: string) => {
      setBusyId(id);
      await resolveEmergencyAlert(id, 'Resolved by Super Admin');
    },
    onSuccess: async (_data, vars) => {
      setBusyId(null);
      Alert.alert('Resolved', 'The sender was notified.');
      queryClient.invalidateQueries({ queryKey: ['owner-emergency-alerts'] });
      try {
        const { notifyOwnerAction } = await import('../../src/services/messaging');
        const ownerEmail = (user as any)?.email ?? (await supabase.auth.getUser()).data.user?.email ?? null;
        await notifyOwnerAction({
          actorId: user?.id ?? '',
          ownerEmail,
          title: 'Emergency alert resolved',
          body: 'An emergency alert was resolved by the owner and the sender was notified.',
          action: 'OWNER_RESOLVE_EMERGENCY',
          tableName: 'emergency_alerts',
          recordId: vars ?? null,
          skipAudit: true,
        });
      } catch { /* non-fatal */ }
    },
    onError: (err: any) => {
      setBusyId(null);
      Alert.alert('Could not resolve', err?.message ?? 'Try again');
    },
  });

  if (isLoading) return <LoadingView message="Loading emergency alerts..." />;

  const active = data.filter((a) => a.is_active);
  const resolved = data.filter((a) => !a.is_active);

  const renderAlert = (a: (typeof data)[number], isActive: boolean) => (
    <Card key={a.id} style={[styles.card, { borderColor: isActive ? Colors.error : theme.border }]}>
      <View style={styles.top}>
        <Text style={[styles.title, { color: isActive ? theme.error : theme.text }]}>🚨 {a.alert_type}</Text>
        <Badge label={a.severity?.toUpperCase() || 'HIGH'} status={isActive ? 'rejected' : 'approved'} size="sm" />
      </View>
      <Text style={[styles.name, { color: theme.text }]}>{a.sender_name || 'Unknown sender'}</Text>
      <Text style={[styles.meta, { color: theme.textSecondary }]}>
        Room {a.room_no || '?'}{a.bed_label ? `/${a.bed_label}` : ''} · {a.property_name || 'PG'}
      </Text>
      {!!a.sender_phone && (
        <TouchableOpacity onPress={() => Linking.openURL(`tel:${a.sender_phone}`)}>
          <Text style={[styles.link, { color: theme.primary }]}>📞 {a.sender_phone}</Text>
        </TouchableOpacity>
      )}
      {!!a.description && <Text style={[styles.meta, { color: theme.text }]}>{a.description}</Text>}
      <Text style={[styles.meta, { color: theme.textMuted }]}>
        {formatRelativeTime(a.created_at)} · broadcast to {a.recipient_count} users
      </Text>
      {isActive && (
        <Button
          title="Mark Resolved"
          variant="primary"
          size="sm"
          onPress={() => resolveMutation.mutate(a.id)}
          isLoading={busyId === a.id}
          style={{ marginTop: Spacing.sm }}
        />
      )}
    </Card>
  );

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: theme.background }]}>
      <ScreenHeader title="Emergency Alerts" subtitle={`${active.length} active · live broadcast to every user`} />
      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={() => { refetch(); }} tintColor={theme.primary} />}
      >
        <Text style={[styles.sectionTitle, { color: theme.error }]}>ACTIVE</Text>
        {active.length === 0 ? (
          <EmptyState icon="✅" title="No Active Emergencies" description="Alerts from tenants appear here instantly with sender name, room and phone." />
        ) : active.map((a) => renderAlert(a, true))}

        {resolved.length > 0 && (
          <>
            <Text style={[styles.sectionTitle, { color: theme.text, marginTop: Spacing.lg }]}>RECENTLY RESOLVED</Text>
            {resolved.slice(0, 20).map((a) => renderAlert(a, false))}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  scroll: { padding: Spacing.base, paddingBottom: Spacing['3xl'] },
  sectionTitle: { fontFamily: Typography.fontFamily.semiBold, fontSize: Typography.size.xs, letterSpacing: 1, marginBottom: Spacing.sm },
  card: { padding: Spacing.base, marginBottom: Spacing.sm, borderWidth: 1 },
  top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: Spacing.xs },
  title: { fontFamily: Typography.fontFamily.bold, fontSize: Typography.size.base, flex: 1, marginRight: Spacing.sm },
  name: { fontFamily: Typography.fontFamily.semiBold, fontSize: Typography.size.base },
  meta: { fontFamily: Typography.fontFamily.regular, fontSize: Typography.size.xs, marginTop: 2, lineHeight: 17 },
  link: { fontFamily: Typography.fontFamily.semiBold, fontSize: Typography.size.sm, marginTop: 4 },
});
