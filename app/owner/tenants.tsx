import React, { useState } from 'react';
import { View, StyleSheet, ScrollView, RefreshControl, TouchableOpacity, Alert, Modal } from 'react-native';
import Text from '../../src/components/ui/AppText';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Linking from 'expo-linking';
import { useQuery, useMutation } from '@tanstack/react-query';
import { Colors, Typography, Spacing, BorderRadius } from '../../src/constants/theme';
import { useThemeStore } from '../../src/stores/themeStore';
import { useAuthStore } from '../../src/stores/authStore';
import { supabase } from '../../src/lib/supabase';
import { formatCurrency, formatDate } from '../../src/utils/helpers';
import { Card } from '../../src/components/ui/Card';
import { Badge } from '../../src/components/ui/Badge';
import { Button } from '../../src/components/ui/Button';
import { Input } from '../../src/components/ui/Input';
import { ScreenHeader, EmptyState, LoadingView } from '../../src/components/ui';
import {
  getOwnerTenantDirectory,
  sendPersonalMessage,
  OwnerTenantRow,
} from '../../src/services/messaging';

export default function OwnerTenantsScreen() {
  const { isDark } = useThemeStore();
  const theme = isDark ? Colors.dark : Colors.light;
  const { user } = useAuthStore();

  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<OwnerTenantRow | null>(null);
  const [messageTitle, setMessageTitle] = useState('');
  const [messageBody, setMessageBody] = useState('');
  const [messageError, setMessageError] = useState('');

  const { data, isLoading, refetch, isRefetching } = useQuery({
    queryKey: ['owner-tenant-directory'],
    queryFn: getOwnerTenantDirectory,
  });

  const messageMutation = useMutation({
    mutationFn: () => sendPersonalMessage(selected!.user_id, messageTitle.trim(), messageBody.trim()),
    onSuccess: async () => {
      const recipientName = selected?.full_name ?? 'Tenant';
      const sentTitle = messageTitle.trim();
      Alert.alert('Message sent', `${recipientName} received a live notification.`);
      setMessageTitle('');
      setMessageBody('');
      setMessageError('');
      try {
        const { notifyOwnerAction } = await import('../../src/services/messaging');
        const ownerEmail = (user as any)?.email ?? (await supabase.auth.getUser()).data.user?.email ?? null;
        await notifyOwnerAction({
          actorId: user?.id ?? '',
          ownerEmail,
          title: 'Personal message sent',
          body: `Sent "${sentTitle}" to ${recipientName}.`,
          action: 'OWNER_SEND_MESSAGE',
          tableName: 'notifications',
        });
      } catch { /* non-fatal */ }
    },
    onError: (err: any) => setMessageError(err?.message ?? 'Could not send message'),
  });

  if (isLoading) return <LoadingView message="Loading tenant directory..." />;

  const rows = (data || []).filter((t) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return [t.full_name, t.email, t.phone, t.room_no, t.property_name, t.company_name, t.college_name]
      .some((v) => (v ?? '').toLowerCase().includes(q));
  });

  const callPhone = (phone?: string | null) => {
    if (!phone) {
      Alert.alert('No phone number', 'This tenant has not provided a call number.');
      return;
    }
    Linking.openURL(`tel:${phone.replace(/\s/g, '')}`);
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: theme.background }]}>
      <ScreenHeader
        title="Tenant Directory"
        subtitle={`${data?.length ?? 0} active tenant(s) · full details, dues and direct contact`}
      />
      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={() => { refetch(); }} tintColor={theme.primary} />}
      >
        <Input
          label="Search tenants"
          placeholder="Name, phone, room, property"
          value={search}
          onChangeText={setSearch}
        />

        {rows.length === 0 ? (
          <EmptyState
            icon="👥"
            title={search ? 'No Matching Tenants' : 'No Active Tenants'}
            description={search ? 'Try a different name, phone or room.' : 'Approved tenants with an active allotment appear here.'}
          />
        ) : (
          rows.map((t) => (
            <TouchableOpacity key={t.tenant_id} activeOpacity={0.8} onPress={() => setSelected(t)}>
              <Card style={styles.card}>
                <View style={styles.cardTop}>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.name, { color: theme.text }]}>{t.full_name}</Text>
                    <Text style={[styles.meta, { color: theme.textSecondary }]}>
                      {t.category?.toUpperCase()} · {t.email}
                    </Text>
                    <Text style={[styles.meta, { color: theme.textSecondary }]}>
                      {t.property_name} · {t.room_no ? `Room ${t.room_no}${t.bed_label ? `/${t.bed_label}` : ''}` : 'Needs bed assignment'}
                    </Text>
                  </View>
                  <Badge label={t.registration_status ?? 'approved'} status="approved" size="sm" />
                </View>
                <View style={[styles.cardFooter, { borderTopColor: theme.border }]}>
                  <Text style={[styles.due, { color: Colors.error }]}>Due: {formatCurrency(t.due_paise || 0)}</Text>
                  <Text style={[styles.meta, { color: theme.textSecondary }]}>Deposit: {formatCurrency(t.deposit_paise || 0)}</Text>
                </View>
              </Card>
            </TouchableOpacity>
          ))
        )}
      </ScrollView>

      <Modal visible={!!selected} transparent animationType="slide">
        <View style={[styles.modalOverlay, { backgroundColor: theme.overlay }]}>
          <View style={[styles.modalContent, { backgroundColor: theme.card }]}>
            <ScrollView showsVerticalScrollIndicator={false}>
              <Text style={[styles.modalTitle, { color: theme.text }]}>{selected?.full_name}</Text>
              <Text style={[styles.modalSub, { color: theme.textSecondary }]}>
                {selected?.category?.toUpperCase()} · Joined {selected ? formatDate(selected.joined_at) : ''}
              </Text>

              <Text style={[styles.sectionTitle, { color: theme.text }]}>CONTACT</Text>
              <InfoRow label="Email" value={selected?.email} muted={theme.textMuted} />
              <InfoRow label="Phone" value={selected?.phone} muted={theme.textMuted} />
              <TouchableOpacity onPress={() => callPhone(selected?.phone)} style={styles.callBtn}>
                <Text style={styles.callBtnText}>📞 Call Tenant</Text>
              </TouchableOpacity>

              <Text style={[styles.sectionTitle, { color: theme.text }]}>ROOM & PAYMENTS</Text>
              <InfoRow label="Property" value={selected?.property_name} muted={theme.textMuted} />
              <InfoRow label="Room / Bed" value={`${selected?.room_no || '—'}${selected?.bed_label ? ` / ${selected.bed_label}` : ''}`} muted={theme.textMuted} />
              <InfoRow label="Deposit paid" value={formatCurrency(selected?.deposit_paise || 0)} muted={theme.textMuted} />
              <InfoRow label="Outstanding dues" value={formatCurrency(selected?.due_paise || 0)} muted={theme.textMuted} />

              <Text style={[styles.sectionTitle, { color: theme.text }]}>REGISTRATION & KYC</Text>
              <InfoRow label="Status" value={selected?.registration_status ?? 'approved'} muted={theme.textMuted} />
              <InfoRow label={selected?.category === 'employee' ? 'Company' : 'College'} value={selected?.company_name || selected?.college_name} muted={theme.textMuted} />

              <Text style={[styles.sectionTitle, { color: theme.text }]}>PERSONAL MESSAGE</Text>
              <Input
                label="Title"
                placeholder="e.g. Rent reminder"
                value={messageTitle}
                onChangeText={(v) => { setMessageTitle(v); setMessageError(''); }}
                error={messageError}
              />
              <Input
                label="Message"
                placeholder="Write a personal note to this tenant"
                value={messageBody}
                onChangeText={(v) => { setMessageBody(v); setMessageError(''); }}
                multiline
                numberOfLines={3}
              />
              <Button
                title="Send Personal Notification"
                variant="primary"
                onPress={() => messageMutation.mutate()}
                isLoading={messageMutation.isPending}
              />
            </ScrollView>
            <Button title="Close" variant="secondary" onPress={() => setSelected(null)} style={{ marginTop: Spacing.sm }} />
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const InfoRow: React.FC<{ label: string; value?: string | number | null; muted: string }> = ({ label, value, muted }) => {
  const { isDark } = useThemeStore();
  return (
    <View style={styles.infoRow}>
      <Text style={[styles.infoLabel, { color: muted }]}>{label}</Text>
      <Text style={[styles.infoValue, { color: (isDark ? Colors.dark : Colors.light).text }]}>{value || '—'}</Text>
    </View>
  );
};

const styles = StyleSheet.create({
  safe: { flex: 1 },
  scroll: { padding: Spacing.base, paddingBottom: Spacing['3xl'] },
  card: { padding: Spacing.base, marginBottom: Spacing.sm },
  cardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  name: { fontFamily: Typography.fontFamily.bold, fontSize: Typography.size.base },
  meta: { fontFamily: Typography.fontFamily.regular, fontSize: Typography.size.xs, marginTop: 2 },
  cardFooter: { flexDirection: 'row', justifyContent: 'space-between', borderTopWidth: 1, marginTop: Spacing.sm, paddingTop: Spacing.sm },
  due: { fontFamily: Typography.fontFamily.semiBold, fontSize: Typography.size.xs },
  modalOverlay: { flex: 1, justifyContent: 'flex-end' },
  modalContent: { borderTopLeftRadius: BorderRadius['2xl'], borderTopRightRadius: BorderRadius['2xl'], padding: Spacing.xl, maxHeight: '88%' },
  modalTitle: { fontFamily: Typography.fontFamily.bold, fontSize: Typography.size.xl },
  modalSub: { fontFamily: Typography.fontFamily.regular, fontSize: Typography.size.sm, marginBottom: Spacing.base },
  sectionTitle: { fontFamily: Typography.fontFamily.semiBold, fontSize: Typography.size.xs, letterSpacing: 1, marginTop: Spacing.base, marginBottom: Spacing.xs },
  infoRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 6 },
  infoLabel: { fontFamily: Typography.fontFamily.regular, fontSize: Typography.size.sm },
  infoValue: { fontFamily: Typography.fontFamily.medium, fontSize: Typography.size.sm, flex: 1, textAlign: 'right', marginLeft: Spacing.sm },
  callBtn: { backgroundColor: Colors.primary, padding: Spacing.md, borderRadius: BorderRadius.lg, alignItems: 'center', marginTop: Spacing.sm },
  callBtnText: { color: '#FFFFFF', fontFamily: Typography.fontFamily.semiBold, fontSize: Typography.size.sm },
});
