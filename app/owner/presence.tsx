import React from 'react';
import { View, StyleSheet, ScrollView, RefreshControl } from 'react-native';
import Text from '../../src/components/ui/AppText';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useQuery } from '@tanstack/react-query';
import { Colors, Typography, Spacing } from '../../src/constants/theme';
import { useThemeStore } from '../../src/stores/themeStore';
import { todayLocalISO, formatRelativeTime } from '../../src/utils/helpers';
import { getOwnerTenantDirectory, getPresenceBoard } from '../../src/services/messaging';
import { Card } from '../../src/components/ui/Card';
import { Badge } from '../../src/components/ui/Badge';
import { ScreenHeader, EmptyState, LoadingView } from '../../src/components/ui';
import { useI18n } from '../../src/hooks/useI18n';

type PresenceStatus = 'present' | 'absent' | 'not_marked';

type PresenceRow = {
  tenant_id: string;
  full_name: string;
  room_no?: string | null;
  bed_label?: string | null;
  property_name?: string | null;
  phone?: string | null;
  email?: string | null;
  presenceStatus: PresenceStatus;
  markedAt: string | null;
};

type SectionProps = {
  title: string;
  items: PresenceRow[];
  theme: {
    text: string;
    textSecondary: string;
    textMuted: string;
  };
  t: (key: any, fallback?: string) => string;
};

function PresenceSection({ title, items, theme, t }: SectionProps) {
  return (
    <View style={{ marginBottom: Spacing.base }}>
      <Text style={[styles.sectionTitle, { color: theme.text }]}>{title} ({items.length})</Text>
      {items.length === 0 ? (
        <Card style={styles.emptyCard}>
          <Text style={[styles.emptyText, { color: theme.textSecondary }]}>No tenants in this group.</Text>
        </Card>
      ) : (
        items.map((tRow) => (
          <Card key={tRow.tenant_id} style={styles.card}>
            <View style={styles.row}>
              <View style={{ flex: 1, paddingRight: Spacing.sm }}>
                <Text style={[styles.name, { color: theme.text }]}>{tRow.full_name}</Text>
                <Text style={[styles.meta, { color: theme.textSecondary }]}>
                  {t('room')} {tRow.room_no || '-'}{tRow.bed_label ? ` / ${tRow.bed_label}` : ''} | {tRow.property_name || 'PG'}
                </Text>
                <Text style={[styles.meta, { color: theme.textMuted }]}>
                  {tRow.phone || tRow.email || '-'}
                  {tRow.markedAt ? ` | ${formatRelativeTime(tRow.markedAt)}` : ''}
                </Text>
              </View>
              <Badge
                label={tRow.presenceStatus === 'not_marked' ? t('notMarked') : tRow.presenceStatus === 'present' ? t('present') : t('absent')}
                status={tRow.presenceStatus === 'present' ? 'approved' : tRow.presenceStatus === 'absent' ? 'rejected' : 'draft'}
                size="sm"
              />
            </View>
          </Card>
        ))
      )}
    </View>
  );
}

export default function OwnerPresenceScreen() {
  const { isDark } = useThemeStore();
  const theme = isDark ? Colors.dark : Colors.light;
  const { t } = useI18n();
  const today = todayLocalISO();

  const { data, isLoading, refetch, isRefetching } = useQuery({
    queryKey: ['owner-presence-dashboard', today],
    queryFn: async () => {
      const [tenants, board] = await Promise.all([getOwnerTenantDirectory(), getPresenceBoard()]);
      const byId = new Map(board.map((r: any) => [r.tenant_id, r]));
      const rows: PresenceRow[] = tenants.map((tenant: any) => {
        const p = byId.get(tenant.tenant_id);
        return {
          tenant_id: tenant.tenant_id,
          full_name: tenant.full_name,
          room_no: tenant.room_no,
          bed_label: tenant.bed_label,
          property_name: tenant.property_name,
          phone: tenant.phone,
          email: tenant.email,
          presenceStatus: (p?.status ?? 'not_marked') as PresenceStatus,
          markedAt: p?.marked_at ?? null,
        };
      });
      return rows;
    },
  });

  if (isLoading) return <LoadingView message={t('loading')} />;

  const rows = data || [];
  const present = rows.filter((r) => r.presenceStatus === 'present');
  const absent = rows.filter((r) => r.presenceStatus === 'absent');
  const notMarked = rows.filter((r) => r.presenceStatus === 'not_marked');

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: theme.background }]}>
      <ScreenHeader
        title={t('tenantPresence')}
        subtitle={`${t('whoIsInPg')} | ${today}`}
        showBack
        onRefresh={() => { refetch(); }}
        refreshing={isRefetching}
      />
      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={() => { refetch(); }} tintColor={theme.primary} />}
      >
        <View style={styles.statsRow}>
          <Card style={[styles.stat, { borderColor: Colors.success + '55' }]}>
            <Text style={[styles.statNum, { color: Colors.success }]}>{present.length}</Text>
            <Text style={[styles.statLabel, { color: theme.textSecondary }]}>{t('presentToday')}</Text>
          </Card>
          <Card style={[styles.stat, { borderColor: Colors.error + '55' }]}>
            <Text style={[styles.statNum, { color: Colors.error }]}>{absent.length}</Text>
            <Text style={[styles.statLabel, { color: theme.textSecondary }]}>{t('notPresent')}</Text>
          </Card>
          <Card style={[styles.stat, { borderColor: theme.border }]}>
            <Text style={[styles.statNum, { color: theme.text }]}>{notMarked.length}</Text>
            <Text style={[styles.statLabel, { color: theme.textSecondary }]}>{t('notMarked')}</Text>
          </Card>
        </View>

        <Card style={styles.summaryCard}>
          <Text style={[styles.summaryTitle, { color: theme.text }]}>{t('presenceOverview')}</Text>
          <Text style={[styles.summaryText, { color: theme.textSecondary }]}>
            {t('total')}: {rows.length} | {t('present')}: {present.length} | {t('notPresent')}: {absent.length + notMarked.length}
          </Text>
        </Card>

        {rows.length === 0 ? (
          <EmptyState icon="📍" title={t('noPresenceData')} description={t('noPresenceHint')} />
        ) : (
          <>
            <PresenceSection title={t('presentToday')} items={present} theme={theme} t={t} />
            <PresenceSection title={t('notPresent')} items={absent} theme={theme} t={t} />
            <PresenceSection title={t('notMarked')} items={notMarked} theme={theme} t={t} />
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  scroll: { padding: Spacing.base, paddingBottom: Spacing['3xl'] },
  statsRow: { flexDirection: 'row', gap: Spacing.sm, marginBottom: Spacing.base },
  stat: { flex: 1, padding: Spacing.md, alignItems: 'center', borderWidth: 1 },
  statNum: { fontFamily: Typography.fontFamily.extraBold, fontSize: Typography.size.xl },
  statLabel: { fontFamily: Typography.fontFamily.medium, fontSize: 10, marginTop: 2, textAlign: 'center' },
  summaryCard: { padding: Spacing.base, marginBottom: Spacing.base },
  summaryTitle: { fontFamily: Typography.fontFamily.bold, fontSize: Typography.size.base },
  summaryText: { fontFamily: Typography.fontFamily.regular, fontSize: Typography.size.xs, marginTop: 4 },
  sectionTitle: { fontFamily: Typography.fontFamily.semiBold, fontSize: Typography.size.xs, letterSpacing: 0.5, marginBottom: Spacing.sm, marginTop: Spacing.xs },
  card: { padding: Spacing.md, marginBottom: Spacing.sm },
  emptyCard: { padding: Spacing.md, marginBottom: Spacing.sm },
  emptyText: { fontFamily: Typography.fontFamily.regular, fontSize: Typography.size.xs },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  name: { fontFamily: Typography.fontFamily.semiBold, fontSize: Typography.size.base },
  meta: { fontFamily: Typography.fontFamily.regular, fontSize: Typography.size.xs, marginTop: 2 },
});
