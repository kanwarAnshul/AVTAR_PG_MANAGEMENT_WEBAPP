import React from 'react';
import { View, StyleSheet, ScrollView, RefreshControl, TouchableOpacity, Dimensions } from 'react-native';
import Text from '../../src/components/ui/AppText';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '../../src/lib/supabase';
import { Colors, Typography, Spacing, BorderRadius } from '../../src/constants/theme';
import { useThemeStore } from '../../src/stores/themeStore';
import { useAuthStore } from '../../src/stores/authStore';
import { formatCurrency, occupancyPercent } from '../../src/utils/helpers';
import { Card } from '../../src/components/ui/Card';
import { LoadingView } from '../../src/components/ui';

const { width } = Dimensions.get('window');

export default function WardenHomeScreen() {
  const { isDark, toggleTheme } = useThemeStore();
  const theme = isDark ? Colors.dark : Colors.light;
  const { profile, user, signOut } = useAuthStore();

  const { data: stats, isLoading, refetch, isRefetching } = useQuery({
    queryKey: ['warden-dashboard-stats', user?.id],
    queryFn: async () => {
      if (!user) return null;

      // Run independent queries in parallel (was sequential, which made the
      // warden home feel slow on real networks).
      const [membershipRes, regRes, bedTotalRes, bedOccRes, dueRes, complaintsRes] =
        await Promise.all([
          supabase
            .from('property_memberships')
            .select('property_id, property:properties(name, address)')
            .eq('user_id', user.id)
            .eq('is_active', true)
            .maybeSingle(),
          supabase
            .from('tenant_registrations')
            .select('id', { count: 'exact', head: true })
            .eq('status', 'pending'),
          supabase.from('beds').select('id', { count: 'exact', head: true }),
          supabase
            .from('beds')
            .select('id', { count: 'exact', head: true })
            .eq('status', 'occupied'),
          supabase
            .from('invoices')
            .select('balance_due')
            .in('status', ['sent', 'partial', 'overdue']),
          supabase
            .from('complaints')
            .select('id', { count: 'exact', head: true })
            .in('status', ['open', 'in_progress']),
        ]);

      const propertyName =
        ((membershipRes.data?.property as any)?.name as string) || 'AVTAR SINGH PG';
      const pendingCount = regRes.count || 0;
      const totalBeds = bedTotalRes.count || 0;
      const occupiedBeds = bedOccRes.count || 0;
      const totalDuesPaise = (dueRes.data || []).reduce(
        (sum: number, i: any) => sum + (i.balance_due || 0),
        0
      );
      const openComplaints = complaintsRes.count || 0;

      return {
        propertyName,
        pendingCount,
        totalBeds,
        occupiedBeds,
        totalDuesPaise,
        openComplaints,
      };
    },
    enabled: !!user,
    staleTime: 30_000,
  });

  if (isLoading) return <LoadingView message="Loading warden portal..." />;

  const {
    propertyName = 'AVTAR SINGH PG',
    pendingCount = 0,
    totalBeds = 0,
    occupiedBeds = 0,
    totalDuesPaise = 0,
    openComplaints = 0,
  } = stats || {};

  const occRate = occupancyPercent(occupiedBeds, totalBeds);

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: theme.background }]}>
      {/* Header */}
      <View style={[styles.header, { borderBottomColor: theme.border }]}>
        <View>
          <Text style={[styles.roleTag, { color: theme.primary }]}>🛡️ WARDEN PORTAL</Text>
          <Text style={[styles.title, { color: theme.text }]} numberOfLines={1}>
            {profile?.full_name || 'Property Warden'}
          </Text>
          <Text style={[styles.propertySub, { color: theme.textSecondary }]}>
            📍 {propertyName}
          </Text>
        </View>
        <View style={styles.headerRight}>
          <TouchableOpacity onPress={toggleTheme} style={styles.iconBtn}>
            <Text style={{ fontSize: 18 }}>{isDark ? '☀️' : '🌙'}</Text>
          </TouchableOpacity>

        </View>
      </View>

      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={() => { refetch(); }} tintColor={theme.primary} />}
      >
        {/* KPI Grid */}
        <View style={styles.kpiGrid}>
          <TouchableOpacity
            style={[styles.kpiCard, { backgroundColor: isDark ? '#422006' : '#FFFBEB', borderColor: isDark ? '#78350F' : '#FDE68A' }]}
            onPress={() => router.push('/warden/approvals')}
          >
            <Text style={[styles.kpiValue, { color: isDark ? '#FBBF24' : '#B45309' }]}>{pendingCount}</Text>
            <Text style={[styles.kpiLabel, { color: isDark ? '#FBBF24' : '#B45309' }]}>Pending KYC</Text>
            <Text style={[styles.kpiHint, { color: isDark ? '#FCD34D' : '#B45309' }]}>Tap to review →</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.kpiCard, { backgroundColor: isDark ? '#1E1B4B' : '#EEF2FF', borderColor: isDark ? '#312E81' : '#C7D2FE' }]}
            onPress={() => router.push('/warden/beds')}
          >
            <Text style={[styles.kpiValue, { color: isDark ? '#A5B4FC' : '#3730A3' }]}>
              {occupiedBeds}/{totalBeds}
            </Text>
            <Text style={[styles.kpiLabel, { color: isDark ? '#A5B4FC' : '#3730A3' }]}>Occupancy ({occRate}%)</Text>
            <Text style={[styles.kpiHint, { color: isDark ? '#C7D2FE' : '#4338CA' }]}>Manage beds →</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.kpiCard, { backgroundColor: isDark ? '#4C0519' : '#FFF1F2', borderColor: isDark ? '#881337' : '#FECDD3' }]}
            onPress={() => router.push('/warden/dues')}
          >
            <Text style={[styles.kpiValue, { color: isDark ? '#FB7185' : '#BE123C' }]}>
              {formatCurrency(totalDuesPaise, true)}
            </Text>
            <Text style={[styles.kpiLabel, { color: isDark ? '#FB7185' : '#BE123C' }]}>Rent Dues</Text>
            <Text style={[styles.kpiHint, { color: isDark ? '#FDA4AF' : '#BE123C' }]}>Collect dues →</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.kpiCard, { backgroundColor: isDark ? '#022C22' : '#ECFDF5', borderColor: isDark ? '#065F46' : '#A7F3D0' }]}
            onPress={() => router.push('/warden/complaints')}
          >
            <Text style={[styles.kpiValue, { color: isDark ? '#34D399' : '#047857' }]}>{openComplaints}</Text>
            <Text style={[styles.kpiLabel, { color: isDark ? '#34D399' : '#047857' }]}>Active Tickets</Text>
            <Text style={[styles.kpiHint, { color: isDark ? '#6EE7B7' : '#047857' }]}>Resolve issues →</Text>
          </TouchableOpacity>
        </View>

        {/* Occupancy Progress Bar */}
        <Card style={styles.occCard}>
          <View style={styles.occHeader}>
            <Text style={[styles.occTitle, { color: theme.text }]}>Real-time Bed Capacity</Text>
            <Text style={[styles.occPct, { color: theme.primary }]}>{occRate}% Filled</Text>
          </View>
          <View style={[styles.progressTrack, { backgroundColor: theme.surfaceAlt }]}>
            <View style={[styles.progressBar, { width: `${occRate}%`, backgroundColor: Colors.primary }]} />
          </View>
          <Text style={[styles.occFooter, { color: theme.textSecondary }]}>
            {totalBeds - occupiedBeds} beds currently available for booking
          </Text>
        </Card>

        {/* Action Panel */}
        <Card style={styles.actionCard}>
          <Text style={[styles.actionSectionTitle, { color: theme.text }]}>OPERATIONAL ACTIONS</Text>

          <TouchableOpacity
            style={[styles.actionRow, { borderBottomColor: theme.border }]}
            onPress={() => router.push('/warden/approvals')}
          >
            <View style={[styles.actionIconBox, { backgroundColor: theme.surfaceAlt }]}>
              <Text style={{ fontSize: 20 }}>📋</Text>
            </View>
            <View style={{ flex: 1, marginLeft: Spacing.sm }}>
              <Text style={[styles.actionTitle, { color: theme.text }]}>Tenant Approval Queue</Text>
              <Text style={[styles.actionSub, { color: theme.textSecondary }]}>
                Verify Student / Employee KYC documents
              </Text>
            </View>
            <Text style={{ fontSize: 18, color: theme.textSecondary }}>›</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.actionRow, { borderBottomColor: theme.border }]}
            onPress={() => router.push('/warden/beds')}
          >
            <View style={[styles.actionIconBox, { backgroundColor: theme.surfaceAlt }]}>
              <Text style={{ fontSize: 20 }}>🛏️</Text>
            </View>
            <View style={{ flex: 1, marginLeft: Spacing.sm }}>
              <Text style={[styles.actionTitle, { color: theme.text }]}>Room & Bed Grid</Text>
              <Text style={[styles.actionSub, { color: theme.textSecondary }]}>
                Atomic allocation, check-ins & releases
              </Text>
            </View>
            <Text style={{ fontSize: 18, color: theme.textSecondary }}>›</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.actionRow, { borderBottomColor: theme.border }]}
            onPress={() => router.push('/warden/dues')}
          >
            <View style={[styles.actionIconBox, { backgroundColor: theme.surfaceAlt }]}>
              <Text style={{ fontSize: 20 }}>💵</Text>
            </View>
            <View style={{ flex: 1, marginLeft: Spacing.sm }}>
              <Text style={[styles.actionTitle, { color: theme.text }]}>Rent Collections</Text>
              <Text style={[styles.actionSub, { color: theme.textSecondary }]}>
                Confirm UPI/Cash receipts from tenants
              </Text>
            </View>
            <Text style={{ fontSize: 18, color: theme.textSecondary }}>›</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.actionRow, { borderBottomWidth: 0 }]}
            onPress={async () => {
              await signOut();
              router.replace('/(auth)/welcome');
            }}
          >
            <View style={[styles.actionIconBox, { backgroundColor: theme.surfaceAlt }]}>
              <Text style={{ fontSize: 20 }}>🚪</Text>
            </View>
            <View style={{ flex: 1, marginLeft: Spacing.sm }}>
              <Text style={[styles.actionTitle, { color: theme.error }]}>Sign Out</Text>
              <Text style={[styles.actionSub, { color: theme.textSecondary }]}>Exit warden session</Text>
            </View>
            <Text style={{ fontSize: 18, color: theme.error }}>›</Text>
          </TouchableOpacity>
        </Card>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: Spacing.base,
    paddingVertical: Spacing.md,
    borderBottomWidth: 1,
  },
  roleTag: { fontFamily: Typography.fontFamily.semiBold, fontSize: 11, letterSpacing: 1 },
  title: { fontFamily: Typography.fontFamily.bold, fontSize: Typography.size.lg, maxWidth: width * 0.65 },
  propertySub: { fontFamily: Typography.fontFamily.regular, fontSize: Typography.size.xs, marginTop: 2 },
  headerRight: { flexDirection: 'row', alignItems: 'center', gap: Spacing.xs },
  iconBtn: { padding: Spacing.xs },
  scroll: { padding: Spacing.base, paddingBottom: Spacing['3xl'] },
  kpiGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm, marginBottom: Spacing.base },
  kpiCard: {
    width: (width - Spacing.base * 2 - Spacing.sm) / 2,
    padding: Spacing.base,
    borderRadius: BorderRadius.xl,
    borderWidth: 1,
  },
  kpiValue: { fontFamily: Typography.fontFamily.extraBold, fontSize: Typography.size['2xl'] },
  kpiLabel: { fontFamily: Typography.fontFamily.semiBold, fontSize: Typography.size.xs, marginTop: 2 },
  kpiHint: { fontFamily: Typography.fontFamily.regular, fontSize: 11, marginTop: Spacing.xs },
  occCard: { padding: Spacing.base, marginBottom: Spacing.base },
  occHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: Spacing.sm },
  occTitle: { fontFamily: Typography.fontFamily.semiBold, fontSize: Typography.size.sm },
  occPct: { fontFamily: Typography.fontFamily.bold, fontSize: Typography.size.sm },
  progressTrack: { height: 10, borderRadius: BorderRadius.full, overflow: 'hidden' },
  progressBar: { height: '100%', borderRadius: BorderRadius.full },
  occFooter: { fontFamily: Typography.fontFamily.regular, fontSize: Typography.size.xs, marginTop: Spacing.sm },
  actionCard: { padding: Spacing.base },
  actionSectionTitle: { fontFamily: Typography.fontFamily.semiBold, fontSize: Typography.size.xs, letterSpacing: 1, marginBottom: Spacing.sm },
  actionRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: Spacing.md, borderBottomWidth: 1 },
  actionIconBox: { width: 36, height: 36, borderRadius: BorderRadius.md, justifyContent: 'center', alignItems: 'center' },
  actionTitle: { fontFamily: Typography.fontFamily.semiBold, fontSize: Typography.size.sm },
  actionSub: { fontFamily: Typography.fontFamily.regular, fontSize: Typography.size.xs, marginTop: 1 },
});
