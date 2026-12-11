import React, { useCallback, useMemo } from 'react';
import { View, StyleSheet, FlatList, RefreshControl } from 'react-native';
import Text from '../../src/components/ui/AppText';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '../../src/lib/supabase';
import { Colors, Typography, Spacing, BorderRadius } from '../../src/constants/theme';
import { useThemeStore } from '../../src/stores/themeStore';
import { formatDate, formatRelativeTime } from '../../src/utils/helpers';
import { Card } from '../../src/components/ui/Card';
import { Badge } from '../../src/components/ui/Badge';
import { ScreenHeader, EmptyState, LoadingView } from '../../src/components/ui';

const ACTION_LABELS: Record<string, string> = {
  APPROVE_TENANT_DIGITAL: 'Approved tenant (digital KYC)',
  APPROVE_TENANT_MANUAL: 'Approved tenant (manual KYC)',
  WARDEN_VERIFY_DIGITAL: 'Verified tenant KYC (digital)',
  WARDEN_VERIFY_MANUAL: 'Verified tenant KYC (manual)',
  WARDEN_FLAG_REGISTRATION: 'Flagged a registration',
  REJECT_TENANT: 'Rejected tenant',
  OWNER_FINAL_APPROVE: 'Final owner approval',
  OWNER_ADD_ROOM: 'Added a room',
  OWNER_EDIT_ROOM: 'Edited a room',
  OWNER_ADD_PROPERTY: 'Added a property',
  OWNER_EDIT_PROPERTY: 'Edited a property',
  OWNER_ADD_WARDEN: 'Added a warden',
  OWNER_UPDATE_WARDEN: 'Updated a warden',
  OWNER_PUBLISH_NOTICE: 'Published a notice',
  ASSIGN_BED: 'Assigned a bed',
  RELEASE_BED: 'Released a bed',
  COLLECT_RENT: 'Collected rent',
  RESOLVE_COMPLAINT: 'Resolved a complaint',
  UPDATE_COMPLAINT: 'Updated a complaint',
  APPROVE_REQUEST: 'Approved a tenant request',
  REJECT_REQUEST: 'Rejected a tenant request',
};

type ActivityRow = {
  id: string;
  action: string;
  actorName: string;
  detail?: string;
  at: string;
  status: 'approved' | 'rejected' | 'pending' | 'resolved' | 'closed' | 'active' | 'inactive';
};

const statusForAction = (action: string, fallback: ActivityRow['status'] = 'approved'): ActivityRow['status'] => {
  if (action.includes('REJECT') || action.includes('FLAG')) return 'rejected';
  if (action.includes('PENDING')) return 'pending';
  return fallback;
};

const MAX_ROWS = 120;

// Keep the payload small: only the columns this screen renders. Avoid `select('*')`
// which pulled large jsonb columns (new_data/old_data) for every audit row.
const fetchWardenActivity = async (): Promise<ActivityRow[]> => {
  const { data: wardens, error: wardenError } = await supabase
    .from('profiles')
    .select('id, full_name, email')
    .eq('role', 'warden');
  if (wardenError) throw wardenError;

  const wardenIds = (wardens || []).map((w: any) => w.id);
  if (!wardenIds.length) return [];

  const nameMap = new Map((wardens || []).map((w: any) => [w.id, w.full_name || w.email || 'Warden']));

  const [eventsRes, complaintsRes, requestsRes] = await Promise.all([
    supabase
      .from('audit_events')
      .select('id, action, actor_id, table_name, created_at')
      .in('actor_id', wardenIds)
      .order('created_at', { ascending: false })
      .limit(80),
    supabase
      .from('complaints')
      .select('id, title, resolution_note, resolved_by, resolved_at, status')
      .in('resolved_by', wardenIds)
      .not('resolved_at', 'is', null)
      .order('resolved_at', { ascending: false })
      .limit(40),
    supabase
      .from('tenant_requests')
      .select('id, title, decision_reason, reviewer_id, updated_at, status')
      .in('reviewer_id', wardenIds)
      .order('updated_at', { ascending: false })
      .limit(40),
  ]);

  const rows: ActivityRow[] = [];

  for (const e of eventsRes.data || []) {
    rows.push({
      id: `audit-${e.id}`,
      action: e.action,
      actorName: nameMap.get(e.actor_id) ?? 'Warden',
      detail: e.table_name ? `on ${e.table_name}` : undefined,
      at: e.created_at,
      status: statusForAction(e.action),
    });
  }

  for (const c of complaintsRes.data || []) {
    rows.push({
      id: `complaint-${c.id}`,
      action: 'RESOLVE_COMPLAINT',
      actorName: nameMap.get(c.resolved_by) ?? 'Warden',
      detail: c.title
        ? `${c.title}${c.resolution_note ? ` — ${c.resolution_note}` : ''}`
        : c.resolution_note || undefined,
      at: c.resolved_at,
      status: c.status === 'closed' ? 'closed' : 'resolved',
    });
  }

  for (const r of requestsRes.data || []) {
    rows.push({
      id: `request-${r.id}`,
      action: r.status === 'rejected' ? 'REJECT_REQUEST' : 'APPROVE_REQUEST',
      actorName: nameMap.get(r.reviewer_id) ?? 'Warden',
      detail: r.title
        ? `${r.title}${r.decision_reason ? ` — ${r.decision_reason}` : ''}`
        : r.decision_reason || undefined,
      at: r.updated_at,
      status: r.status === 'rejected' ? 'rejected' : r.status === 'pending' ? 'pending' : 'approved',
    });
  }

  return rows
    .filter((row) => !!row.at)
    .sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime())
    .slice(0, MAX_ROWS);
};

const ActivityCard = React.memo(function ActivityCard({ item }: { item: ActivityRow }) {
  const { isDark } = useThemeStore();
  const theme = isDark ? Colors.dark : Colors.light;
  return (
    <Card style={styles.card}>
      <View style={styles.row}>
        <View style={{ flex: 1 }}>
          <Text style={[styles.action, { color: theme.text }]}>
            {ACTION_LABELS[item.action] ?? item.action}
          </Text>
          <Text style={[styles.meta, { color: theme.textSecondary }]}>
            {item.actorName} · {formatDate(item.at)} ({formatRelativeTime(item.at)})
          </Text>
          {item.detail ? (
            <Text style={[styles.detail, { color: theme.textSecondary }]} numberOfLines={3}>
              {item.detail}
            </Text>
          ) : null}
        </View>
        <Badge label={item.status} status={item.status} size="sm" />
      </View>
    </Card>
  );
});

export default function OwnerActivityScreen() {
  const { isDark } = useThemeStore();
  const theme = isDark ? Colors.dark : Colors.light;

  const { data = [], isLoading, refetch, isRefetching } = useQuery({
    queryKey: ['owner-warden-activity'],
    queryFn: fetchWardenActivity,
    staleTime: 60_000,
    refetchOnWindowFocus: false,
  });

  const renderItem = useCallback(({ item }: { item: ActivityRow }) => <ActivityCard item={item} />, []);

  const header = useMemo(() => {
    if (!data.length) return null;
    return (
      <View style={[styles.summary, { backgroundColor: Colors.primaryLight }]}>
        <Text style={[styles.summaryValue, { color: Colors.light.primary }]}>{data.length}</Text>
        <Text style={[styles.summaryLabel, { color: Colors.light.textSecondary }]}>
          recent warden actions & resolutions
        </Text>
      </View>
    );
  }, [data.length]);

  if (isLoading) return <LoadingView message="Loading warden activity..." />;

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: theme.background }]}>
      <ScreenHeader
        title="Warden Activity"
        subtitle="Every action and resolution by your wardens"
        onRefresh={() => refetch()}
        refreshing={isRefetching}
      />
      <FlatList
        data={data}
        keyExtractor={(item) => item.id}
        renderItem={renderItem}
        ListHeaderComponent={header ?? undefined}
        contentContainerStyle={styles.scroll}
        initialNumToRender={12}
        maxToRenderPerBatch={10}
        windowSize={7}
        removeClippedSubviews
        refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={() => { refetch(); }} tintColor={theme.primary} />}
        ListEmptyComponent={
          <EmptyState
            icon="👁️"
            title="No Warden Activity Yet"
            description="Approvals, bed assignments, complaints and requests handled by wardens will appear here."
          />
        }
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  scroll: { padding: Spacing.base, paddingBottom: Spacing['3xl'] },
  summary: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    borderRadius: BorderRadius.lg,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    marginBottom: Spacing.md,
  },
  summaryValue: { fontFamily: Typography.fontFamily.bold, fontSize: Typography.size.xl },
  summaryLabel: { fontFamily: Typography.fontFamily.medium, fontSize: Typography.size.xs, flex: 1 },
  card: { padding: Spacing.md, marginBottom: Spacing.sm },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: Spacing.sm },
  action: { fontFamily: Typography.fontFamily.semiBold, fontSize: Typography.size.sm },
  meta: { fontFamily: Typography.fontFamily.regular, fontSize: Typography.size.xs, marginTop: 2 },
  detail: { fontFamily: Typography.fontFamily.regular, fontSize: Typography.size.xs, marginTop: 4, lineHeight: 17 },
});
