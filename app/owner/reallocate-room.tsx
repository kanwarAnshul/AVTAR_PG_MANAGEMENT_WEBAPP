import React, { useMemo, useState } from 'react';
import { View, StyleSheet, ScrollView, RefreshControl, TouchableOpacity } from 'react-native';
import Text from '../../src/components/ui/AppText';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '../../src/lib/supabase';
import { Colors, Typography, Spacing, BorderRadius } from '../../src/constants/theme';
import { useThemeStore } from '../../src/stores/themeStore';
import { useAuthStore } from '../../src/stores/authStore';
import { formatCurrency, friendlyDbError } from '../../src/utils/helpers';
import { Card } from '../../src/components/ui/Card';
import { Button } from '../../src/components/ui/Button';
import { Input } from '../../src/components/ui/Input';
import { ScreenHeader, EmptyState, LoadingView } from '../../src/components/ui';

type TenantRow = {
  id: string;
  full_name: string;
  category: 'student' | 'employee';
  phone: string | null;
  property_id: string;
  room_no: string;
  bed_label: string;
  current_bed_id: string | null;
};

type RoomRow = {
  id: string;
  room_no: string;
  sharing_type: number;
  monthly_rent: number;
  deposit_amt: number;
  beds: { id: string; label: string; status: string }[];
};

export default function OwnerReallocateRoomScreen() {
  const { isDark } = useThemeStore();
  const theme = isDark ? Colors.dark : Colors.light;
  const styles = useMemo(() => createStyles(theme), [theme]);
  const { user } = useAuthStore();
  const queryClient = useQueryClient();

  const [search, setSearch] = useState('');
  const [selectedTenant, setSelectedTenant] = useState<TenantRow | null>(null);
  const [selectedRoom, setSelectedRoom] = useState<RoomRow | null>(null);
  const [selectedBed, setSelectedBed] = useState<{ id: string; label: string } | null>(null);
  const [mutationError, setMutationError] = useState<string | null>(null);

  // Tenants with an active tenancy (the only ones that can be reallocated).
  const { data: tenants, isLoading, refetch, isRefetching } = useQuery({
    queryKey: ['owner-reallocate-tenants'],
    refetchOnMount: 'always',
    queryFn: async () => {
      const { data, error } = await supabase
        .from('tenants')
        .select(`
          id,
          full_name,
          category,
          phone,
          property_id,
          tenancies!inner(
            id,
            room_id,
            bed_id,
            status,
            rooms(room_no),
            beds(label)
          )
        `)
        .eq('tenancies.status', 'active');

      if (error) throw error;

      return ((data || []) as any[]).map((t): TenantRow => {
        const tenancy = Array.isArray(t.tenancies) ? t.tenancies[0] : t.tenancies;
        return {
          id: t.id,
          full_name: t.full_name,
          category: t.category,
          phone: t.phone,
          property_id: t.property_id,
          room_no: tenancy?.rooms?.room_no ?? '—',
          bed_label: tenancy?.beds?.label ?? '—',
          current_bed_id: tenancy?.bed_id ?? null,
        };
      });
    },
  });

  // Rooms (with beds) in the selected tenant's property.
  const { data: rooms, isLoading: roomsLoading } = useQuery({
    queryKey: ['owner-reallocate-rooms', selectedTenant?.property_id],
    enabled: !!selectedTenant,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('rooms')
        .select('id, room_no, sharing_type, monthly_rent, deposit_amt, beds(id, label, status)')
        .eq('property_id', selectedTenant!.property_id)
        .eq('is_active', true)
        .order('room_no');

      if (error) throw error;
      return (data || []) as unknown as RoomRow[];
    },
  });

  const reallocateMutation = useMutation({
    mutationFn: async () => {
      if (!selectedTenant || !selectedRoom || !selectedBed) {
        throw new Error('Select tenant, room, and bed first');
      }

      const tenantId = selectedTenant.id;
      const newBedId = selectedBed.id;

      // 1. Find the tenant's active tenancy.
      const { data: tenancy, error: tenancyError } = await supabase
        .from('tenancies')
        .select('id, room_id, bed_id')
        .eq('tenant_id', tenantId)
        .eq('status', 'active')
        .maybeSingle();

      if (tenancyError) throw new Error(friendlyDbError(tenancyError));
      if (!tenancy) throw new Error('No active tenancy found for this tenant.');
      if (tenancy.bed_id === newBedId) throw new Error('The tenant is already in this bed.');

      // 2. Refuse to move into a bed that still has a live allocation. The
      //    `available` status alone can be stale, and the DB enforces one
      //    active allocation per bed (`uq_bed_active`).
      const { data: targetAlloc, error: targetError } = await supabase
        .from('bed_allocations')
        .select('id')
        .eq('bed_id', newBedId)
        .is('released_at', null)
        .maybeSingle();

      if (targetError) throw new Error(friendlyDbError(targetError));
      if (targetAlloc) {
        throw new Error('That bed is already occupied. Refresh and choose another bed.');
      }

      const oldBedId = tenancy.bed_id;

      // Keep the old allocation around so we can restore it if a later step fails.
      const { data: oldAlloc } = await supabase
        .from('bed_allocations')
        .select('id')
        .eq('tenancy_id', tenancy.id)
        .is('released_at', null)
        .maybeSingle();

      // 3. Release the old bed allocation.
      const { error: releaseError } = await supabase
        .from('bed_allocations')
        .update({ released_at: new Date().toISOString() })
        .eq('tenancy_id', tenancy.id)
        .is('released_at', null);

      if (releaseError) throw new Error(friendlyDbError(releaseError));

      // 4. Record the new allocation.
      const { error: allocateError } = await supabase
        .from('bed_allocations')
        .insert({ bed_id: newBedId, tenancy_id: tenancy.id, allocated_by: user?.id });

      if (allocateError) {
        // Roll the old allocation back so the tenant is never left bed-less.
        if (oldAlloc) {
          await supabase.from('bed_allocations').update({ released_at: null }).eq('id', oldAlloc.id);
        }
        throw new Error(friendlyDbError(allocateError));
      }

      // 5. Point the tenancy at the new room/bed.
      const { error: updateError } = await supabase
        .from('tenancies')
        .update({ room_id: selectedRoom.id, bed_id: newBedId })
        .eq('id', tenancy.id);

      if (updateError) {
        // Roll everything back.
        await supabase
          .from('bed_allocations')
          .delete()
          .eq('bed_id', newBedId)
          .eq('tenancy_id', tenancy.id)
          .is('released_at', null);
        if (oldAlloc) {
          await supabase.from('bed_allocations').update({ released_at: null }).eq('id', oldAlloc.id);
        }
        throw new Error(friendlyDbError(updateError));
      }

      // 6. Keep bed statuses consistent.
      await supabase.from('beds').update({ status: 'available' }).eq('id', oldBedId);
      const { error: bedError } = await supabase
        .from('beds')
        .update({ status: 'occupied' })
        .eq('id', newBedId);

      if (bedError) throw new Error(friendlyDbError(bedError));

      // 7. Audit trail (non-fatal).
      try {
        await supabase.from('audit_events').insert({
          actor_id: user?.id,
          action: 'OWNER_REALLOCATE_ROOM',
          table_name: 'tenancies',
          record_id: tenancy.id,
          old_data: { room_id: tenancy.room_id, bed_id: oldBedId },
          new_data: { room_id: selectedRoom.id, bed_id: newBedId },
        });
      } catch {
        /* non-fatal */
      }

      return { tenantId, newBedId };
    },
    onSuccess: async () => {
      const movedTenant = selectedTenant?.full_name ?? 'Tenant';
      const destRoom = selectedRoom?.room_no ?? '';
      const destBed = selectedBed?.label ?? '';
      queryClient.invalidateQueries();
      setMutationError(null);
      setSelectedRoom(null);
      setSelectedBed(null);
      setSelectedTenant(null);
      try {
        const { notifyOwnerAction } = await import('../../src/services/messaging');
        const ownerEmail = (user as any)?.email ?? (await supabase.auth.getUser()).data.user?.email ?? null;
        await notifyOwnerAction({
          actorId: user?.id ?? '',
          ownerEmail,
          title: 'Room reallocated',
          body: `${movedTenant} was moved to room ${destRoom}, bed ${destBed}.`.trim(),
          action: 'OWNER_REALLOCATE_ROOM',
          tableName: 'tenancies',
          skipAudit: true,
        });
      } catch { /* non-fatal */ }
    },
    onError: (err: any) => {
      // Surface the failure in the UI instead of silently closing.
      setMutationError(err?.message ?? 'Could not reallocate room.');
    },
  });

  const filteredTenants = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return tenants || [];
    return (tenants || []).filter(
      (t) =>
        t.full_name.toLowerCase().includes(q) ||
        t.room_no.toLowerCase().includes(q) ||
        (t.phone || '').includes(q)
    );
  }, [tenants, search]);

  const availableRooms = useMemo(() => {
    return (rooms || [])
      .map((room) => ({
        ...room,
        beds: (room.beds || []).filter(
          (b) => b.status === 'available' && b.id !== selectedTenant?.current_bed_id
        ),
      }))
      .filter((room) => room.beds.length > 0);
  }, [rooms, selectedTenant?.current_bed_id]);

  if (isLoading) return <LoadingView message="Loading tenant directory..." />;
  if (selectedTenant && roomsLoading) return <LoadingView message="Loading rooms inventory..." />;

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: theme.background }]}>
      <ScreenHeader
        title="Reallocate Room"
        subtitle={selectedTenant ? `Moving ${selectedTenant.full_name}` : 'Move a tenant to a new room'}
      />
      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={
          <RefreshControl refreshing={isRefetching} onRefresh={() => { refetch(); }} tintColor={theme.primary} />
        }
      >
        {/* Step 1: tenant */}
        {!selectedTenant ? (
          <Card style={styles.card}>
            <Text style={[styles.sectionTitle, { color: theme.text }]}>1 · Select Tenant</Text>
            <Input
              label="Search tenant"
              placeholder="Name, phone or room"
              value={search}
              onChangeText={setSearch}
            />
            {filteredTenants.length === 0 ? (
              <EmptyState
                icon="👥"
                title={search ? 'No Matching Tenants' : 'No Active Tenants'}
                description={
                  search
                    ? 'Try a different name, phone or room.'
                    : 'A tenant appears here only after approval AND bed assignment (active tenancy). Approve the tenant, assign a bed, then reallocate from here.'
                }
              />
            ) : (
              filteredTenants.map((tenant) => (
                <TouchableOpacity
                  key={tenant.id}
                  style={[styles.row, { borderColor: theme.border }]}
                  onPress={() => {
                    setSelectedTenant(tenant);
                    setSelectedRoom(null);
                    setSelectedBed(null);
                    setMutationError(null);
                  }}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.rowTitle, { color: theme.text }]}>{tenant.full_name}</Text>
                    <Text style={[styles.rowMeta, { color: theme.textSecondary }]}>
                      {tenant.category?.toUpperCase()} · Room {tenant.room_no} · Bed {tenant.bed_label}
                      {tenant.phone ? ` · ${tenant.phone}` : ''}
                    </Text>
                  </View>
                  <Text style={{ color: theme.primary, fontSize: 18 }}>›</Text>
                </TouchableOpacity>
              ))
            )}
          </Card>
        ) : (
          <Card style={styles.card}>
            <View style={styles.summaryRow}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.sectionTitle, { color: theme.text }]}>Current Tenant</Text>
                <Text style={[styles.rowTitle, { color: theme.text }]}>{selectedTenant.full_name}</Text>
                <Text style={[styles.rowMeta, { color: theme.textSecondary }]}>
                  Room {selectedTenant.room_no} · Bed {selectedTenant.bed_label}
                </Text>
              </View>
              <TouchableOpacity
                onPress={() => {
                  setSelectedTenant(null);
                  setSelectedRoom(null);
                  setSelectedBed(null);
                  setMutationError(null);
                }}
              >
                <Text style={{ color: theme.primary, fontFamily: Typography.fontFamily.semiBold, fontSize: Typography.size.sm }}>
                  Change
                </Text>
              </TouchableOpacity>
            </View>
          </Card>
        )}

        {/* Step 2: room */}
        {selectedTenant && !selectedRoom ? (
          <Card style={styles.card}>
            <Text style={[styles.sectionTitle, { color: theme.text }]}>2 · Select New Room</Text>
            {availableRooms.length === 0 ? (
              <EmptyState
                icon="🏠"
                title="No Rooms With Free Beds"
                description="Every bed in this property is occupied or under maintenance."
              />
            ) : (
              availableRooms.map((room) => (
                <TouchableOpacity
                  key={room.id}
                  style={[styles.row, { borderColor: theme.border }]}
                  onPress={() => {
                    setSelectedRoom(room);
                    setSelectedBed(null);
                  }}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.rowTitle, { color: theme.text }]}>Room {room.room_no}</Text>
                    <Text style={[styles.rowMeta, { color: theme.textSecondary }]}>
                      {room.sharing_type} sharing · {formatCurrency(room.monthly_rent)}/mo ·{' '}
                      {room.beds.length} free bed{room.beds.length > 1 ? 's' : ''}
                    </Text>
                  </View>
                  <Text style={{ color: theme.primary, fontSize: 18 }}>›</Text>
                </TouchableOpacity>
              ))
            )}
          </Card>
        ) : null}

        {/* Step 3: bed */}
        {selectedTenant && selectedRoom ? (
          <Card style={styles.card}>
            <View style={styles.summaryRow}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.sectionTitle, { color: theme.text }]}>3 · Select New Bed</Text>
                <Text style={[styles.rowMeta, { color: theme.textSecondary }]}>
                  Room {selectedRoom.room_no} · {formatCurrency(selectedRoom.monthly_rent)}/mo
                </Text>
              </View>
              <TouchableOpacity onPress={() => { setSelectedRoom(null); setSelectedBed(null); }}>
                <Text style={{ color: theme.primary, fontFamily: Typography.fontFamily.semiBold, fontSize: Typography.size.sm }}>
                  Change
                </Text>
              </TouchableOpacity>
            </View>
            <View style={styles.bedRow}>
              {selectedRoom.beds.map((bed) => {
                const isSelected = selectedBed?.id === bed.id;
                return (
                  <TouchableOpacity
                    key={bed.id}
                    style={[
                      styles.bedChip,
                      {
                        backgroundColor: isSelected ? theme.primary : theme.surfaceAlt,
                        borderColor: isSelected ? theme.primary : theme.border,
                      },
                    ]}
                    onPress={() => setSelectedBed({ id: bed.id, label: bed.label })}
                  >
                    <Text
                      style={{
                        color: isSelected ? '#FFFFFF' : theme.text,
                        fontFamily: Typography.fontFamily.semiBold,
                        fontSize: Typography.size.sm,
                      }}
                    >
                      Bed {bed.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {mutationError ? (
              <Text style={{ color: theme.error, fontSize: Typography.size.xs, marginTop: Spacing.sm }}>
                ⚠️ {mutationError}
              </Text>
            ) : null}

            <Button
              title={
                reallocateMutation.isPending
                  ? 'Reallocating...'
                  : selectedBed
                    ? `Move to Room ${selectedRoom.room_no}, Bed ${selectedBed.label}`
                    : 'Select a bed to continue'
              }
              variant="primary"
              fullWidth
              disabled={!selectedBed || reallocateMutation.isPending}
              onPress={() => {
                setMutationError(null);
                reallocateMutation.mutate();
              }}
              style={{ marginTop: Spacing.md }}
            />
          </Card>
        ) : null}

        {reallocateMutation.isSuccess ? (
          <View style={[styles.successBanner, { backgroundColor: theme.success + '20', borderColor: theme.success }]}>
            <Text style={{ color: theme.text, fontFamily: Typography.fontFamily.medium, fontSize: Typography.size.sm }}>
              ✅ Tenant moved successfully.
            </Text>
          </View>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const createStyles = (theme: (typeof Colors)['light']) =>
  StyleSheet.create({
    safe: { flex: 1 },
    scroll: { padding: Spacing.base, paddingBottom: Spacing['3xl'] },
    sectionTitle: {
      fontFamily: Typography.fontFamily.semiBold,
      fontSize: Typography.size.xs,
      letterSpacing: 1,
      marginBottom: Spacing.sm,
      textTransform: 'uppercase',
    },
    card: { padding: Spacing.base, marginBottom: Spacing.md },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingVertical: Spacing.md,
      borderBottomWidth: 1,
      gap: Spacing.sm,
    },
    rowTitle: { fontFamily: Typography.fontFamily.semiBold, fontSize: Typography.size.sm },
    rowMeta: { fontFamily: Typography.fontFamily.regular, fontSize: Typography.size.xs, marginTop: 2 },
    summaryRow: { flexDirection: 'row', alignItems: 'flex-start', gap: Spacing.sm },
    bedRow: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm, marginTop: Spacing.xs },
    bedChip: {
      paddingVertical: Spacing.sm,
      paddingHorizontal: Spacing.md,
      borderRadius: BorderRadius.md,
      borderWidth: 1,
    },
    successBanner: {
      padding: Spacing.base,
      borderRadius: BorderRadius.md,
      borderWidth: 1,
      marginTop: Spacing.sm,
    },
  });
