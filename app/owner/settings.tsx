import React, { useState } from 'react';
import { View, StyleSheet, ScrollView, TouchableOpacity } from 'react-native';
import Text from '../../src/components/ui/AppText';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { Colors, Typography, Spacing, BorderRadius } from '../../src/constants/theme';
import { useThemeStore } from '../../src/stores/themeStore';
import { useAuthStore } from '../../src/stores/authStore';
import { Card } from '../../src/components/ui/Card';
import { Badge } from '../../src/components/ui/Badge';
import { ScreenHeader, ConfirmDialog } from '../../src/components/ui';
import { ThemePicker } from '../../src/components/ThemePicker';
import { Button } from '../../src/components/ui/Button';
import { ensurePanKey, getPanKeyStatus } from '../../src/services/messaging';
import { supabase } from '../../src/lib/supabase';
import { useI18n } from '../../src/hooks/useI18n';

export default function OwnerSettingsScreen() {
  const { isDark } = useThemeStore();
  const theme = isDark ? Colors.dark : Colors.light;
  const { profile, user, signOut } = useAuthStore();
  const { t, language, setLanguage, options } = useI18n();

  const [logoutModalVisible, setLogoutModalVisible] = useState(false);
  const [panBusy, setPanBusy] = useState(false);
  const [panMessage, setPanMessage] = useState('');

  const { data: panStatus, refetch: loadPanStatus } = useQuery({
    queryKey: ['owner-pan-key-status'],
    queryFn: getPanKeyStatus,
    retry: false,
  });

  const repairPanKey = async () => {
    setPanBusy(true);
    setPanMessage('');
    try {
      await ensurePanKey();
      await loadPanStatus();
      setPanMessage('PAN encryption key is active. Legacy employee PAN numbers can now be decrypted.');
      try {
        const { notifyOwnerAction } = await import('../../src/services/messaging');
        const ownerEmail = (user as any)?.email ?? (await supabase.auth.getUser()).data.user?.email ?? null;
        await notifyOwnerAction({
          actorId: user?.id ?? '',
          ownerEmail,
          title: 'Legacy PAN encryption key checked',
          body: 'The legacy PAN encryption key was verified/repaired in Owner Settings.',
          action: 'OWNER_REPAIR_PAN_KEY',
          tableName: 'app_secrets',
        });
      } catch { /* non-fatal */ }
    } catch (err: any) {
      setPanMessage(err?.message ?? 'PAN key repair failed.');
    } finally {
      setPanBusy(false);
    }
  };

  const handleSignOut = async () => {
    await signOut();
    router.replace('/(auth)/welcome');
  };

  const navRows: { title: string; sub: string; icon: string; href: any }[] = [
    { title: t('profile'), sub: 'Edit email info, phone, password & photo', icon: '👤', href: '/owner/profile' },
    { title: t('roomsInventory'), sub: 'Add rooms, photos, BHK & rent charges', icon: '🏠', href: '/owner/rooms' },
    { title: 'Warden Management', sub: 'Assign property wardens and their access', icon: '🛡️', href: '/owner/wardens' },
    { title: t('notices'), sub: 'Notices and fine communication', icon: '📢', href: '/owner/notices' },
    { title: t('privacyPolicy'), sub: 'Write or template the tenant-visible policy', icon: '🔒', href: '/owner/privacy' },
    { title: t('terms'), sub: 'Author terms + optional tenant login gate', icon: '📄', href: '/owner/terms' },
    { title: t('formerTenants'), sub: 'Past tenants: contact, family & feedback', icon: '🗂️', href: '/owner/former-tenants' },
    { title: t('activity'), sub: 'Audit checks on warden work', icon: '📋', href: '/owner/activity' },
  ];

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: theme.background }]}>
      <ScreenHeader
        title={t('settings')}
        subtitle="Global configurations, security & appearance"
        showBack
      />

      <ScrollView contentContainerStyle={styles.scroll}>
        <Card style={styles.card}>
          <View style={styles.profileRow}>
            <View style={[styles.avatar, { backgroundColor: Colors.accent }]}>
              <Text style={{ fontSize: 24 }}>👑</Text>
            </View>
            <View style={{ flex: 1, marginLeft: Spacing.md }}>
              <Text style={[styles.ownerName, { color: theme.text }]}>{profile?.full_name || 'Super Admin'}</Text>
              <Text style={[styles.ownerEmail, { color: theme.textSecondary }]}>{profile?.email}</Text>
              <Badge label="SUPER ADMIN" status="urgent" size="sm" />
            </View>
          </View>
        </Card>

        <Card style={styles.card}>
          <Text style={[styles.sectionTitle, { color: theme.text }]}>{t('language')}</Text>
          <Text style={[styles.infoText, { color: theme.textSecondary }]}>{t('languageHint')}</Text>
          <View style={styles.langGrid}>
            {options.map((opt) => {
              const active = opt.code === language;
              return (
                <TouchableOpacity
                  key={opt.code}
                  onPress={() => setLanguage(opt.code)}
                  style={[
                    styles.langChip,
                    { borderColor: active ? Colors.primary : theme.border, backgroundColor: active ? Colors.primary + '18' : theme.surfaceAlt },
                  ]}
                >
                  <Text style={[styles.langNative, { color: active ? Colors.primary : theme.text }]}>{opt.nativeLabel}</Text>
                  <Text style={[styles.langLabel, { color: theme.textSecondary }]}>{opt.label}</Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </Card>

        <Card style={styles.card}>
          <Text style={[styles.sectionTitle, { color: theme.text }]}>SECURITY & COMPLIANCE</Text>
          <View style={styles.secRow}>
            <Text style={[styles.secLabel, { color: theme.text }]}>Row Level Security (RLS)</Text>
            <Badge label="ENFORCED" status="approved" size="sm" />
          </View>
          <View style={styles.secRow}>
            <Text style={[styles.secLabel, { color: theme.text }]}>PAN Storage</Text>
            <Badge label="AES-256 ENCRYPTED" status="approved" size="sm" />
          </View>
          <View style={styles.secRow}>
            <Text style={[styles.secLabel, { color: theme.text }]}>Document Storage</Text>
            <Badge label="SIGNED URLS" status="approved" size="sm" />
          </View>
          <View style={styles.secRow}>
            <Text style={[styles.secLabel, { color: theme.text }]}>Password Recovery</Text>
            <Badge label="EMAIL ONLY" status="approved" size="sm" />
          </View>
        </Card>

        <Card style={styles.card}>
          <Text style={[styles.sectionTitle, { color: theme.text }]}>LEGACY PAN ENCRYPTION KEY</Text>
          <View style={styles.secRow}>
            <Text style={[styles.secLabel, { color: theme.text }]}>Key status</Text>
            <Badge
              label={panStatus?.exists ? `ACTIVE (${panStatus.length} chars)` : 'MISSING'}
              status={panStatus?.exists ? 'approved' : 'rejected'}
              size="sm"
            />
          </View>
          <Text style={[styles.infoText, { color: theme.textSecondary }]}>
            For legacy employee records only (new registrations use Aadhaar). If an older PAN cannot be decrypted, tap repair.
          </Text>
          {!!panMessage && <Text style={[styles.infoText, { color: panStatus?.exists ? Colors.success : theme.error }]}>{panMessage}</Text>}
          <Button title="Repair / Generate PAN Key" variant="secondary" size="sm" onPress={repairPanKey} isLoading={panBusy} style={{ marginTop: Spacing.sm }} />
        </Card>

        <Card style={styles.card}>
          <Text style={[styles.sectionTitle, { color: theme.text }]}>MANAGEMENT</Text>
          {navRows.map((row, i) => (
            <TouchableOpacity
              key={row.title}
              style={[styles.prefRow, { borderBottomColor: theme.border, borderBottomWidth: i === navRows.length - 1 ? 0 : 1 }]}
              onPress={() => router.push(row.href)}
            >
              <View style={{ flex: 1, paddingRight: Spacing.sm }}>
                <Text style={[styles.prefTitle, { color: theme.text }]}>{row.icon}  {row.title}</Text>
                <Text style={[styles.prefSub, { color: theme.textSecondary }]}>{row.sub}</Text>
              </View>
              <Text style={{ fontSize: 18, color: theme.primary }}>›</Text>
            </TouchableOpacity>
          ))}
        </Card>

        <Card style={styles.card}>
          <Text style={[styles.sectionTitle, { color: theme.text }]}>APP PREFERENCES</Text>
          <ThemePicker />
          <TouchableOpacity style={[styles.prefRow, { borderBottomColor: theme.border }]} onPress={() => router.push('/owner/notices?type=rules' as any)}>
            <View>
              <Text style={[styles.prefTitle, { color: theme.text }]}>Property House Rules</Text>
              <Text style={[styles.prefSub, { color: theme.textSecondary }]}>Write / update PG rules - shown to every tenant</Text>
            </View>
            <Text style={{ fontSize: 18, color: theme.primary }}>›</Text>
          </TouchableOpacity>
          <TouchableOpacity style={[styles.prefRow, { borderBottomWidth: 0 }]} onPress={() => setLogoutModalVisible(true)}>
            <View>
              <Text style={[styles.prefTitle, { color: theme.error }]}>Log Out Super Admin</Text>
              <Text style={[styles.prefSub, { color: theme.textSecondary }]}>Sign out of this administrative device</Text>
            </View>
            <Text style={{ fontSize: 18, color: theme.error }}>↪</Text>
          </TouchableOpacity>
        </Card>
      </ScrollView>

      <ConfirmDialog
        visible={logoutModalVisible}
        title="Sign Out of Admin Console?"
        message="Are you sure you want to end your owner administrative session?"
        confirmLabel="Sign Out"
        variant="danger"
        onConfirm={handleSignOut}
        onCancel={() => setLogoutModalVisible(false)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  scroll: { padding: Spacing.base, paddingBottom: Spacing['3xl'] },
  card: { marginBottom: Spacing.base, padding: Spacing.base },
  profileRow: { flexDirection: 'row', alignItems: 'center' },
  avatar: { width: 50, height: 50, borderRadius: 25, justifyContent: 'center', alignItems: 'center' },
  ownerName: { fontFamily: Typography.fontFamily.bold, fontSize: Typography.size.base },
  ownerEmail: { fontFamily: Typography.fontFamily.regular, fontSize: Typography.size.xs, marginTop: 1, marginBottom: 4 },
  sectionTitle: { fontFamily: Typography.fontFamily.semiBold, fontSize: Typography.size.xs, letterSpacing: 1, marginBottom: Spacing.sm },
  secRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: Spacing.xs },
  secLabel: { fontFamily: Typography.fontFamily.medium, fontSize: Typography.size.xs },
  prefRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: Spacing.sm, borderBottomWidth: 1 },
  prefTitle: { fontFamily: Typography.fontFamily.medium, fontSize: Typography.size.sm },
  prefSub: { fontFamily: Typography.fontFamily.regular, fontSize: Typography.size.xs, marginTop: 2 },
  infoText: { fontFamily: Typography.fontFamily.regular, fontSize: Typography.size.xs, lineHeight: 18, marginBottom: Spacing.sm },
  langGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  langChip: { paddingVertical: Spacing.sm, paddingHorizontal: Spacing.md, borderRadius: BorderRadius.lg, borderWidth: 1, minWidth: 96 },
  langNative: { fontFamily: Typography.fontFamily.semiBold, fontSize: Typography.size.sm },
  langLabel: { fontFamily: Typography.fontFamily.regular, fontSize: 10, marginTop: 2 },
});
