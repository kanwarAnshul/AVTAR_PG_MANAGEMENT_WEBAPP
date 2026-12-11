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
import { Badge } from '../../src/components/ui/Badge';
import { Button } from '../../src/components/ui/Button';
import { Input } from '../../src/components/ui/Input';
import { ScreenHeader, EmptyState, LoadingView } from '../../src/components/ui';

type TenantRow = {
  id: string;
  user_id: string | null;
  full_name: string;
  category: 'student' | 'employee';
  phone: string | null;
  property_id: string;
  hasActiveTenancy: boolean;
  room_no: string | null;
  bed_label: string | null;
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

  // Both approved unassigned tenants (need initial bed) and active tenants (reallocate).
  const { data: tenants, isLoading, refetch, isRefetching } = useQuery({
    queryKey: ['owner-reallocate-tenants'],
    refetchOnMount: 'always',
    queryFn: async () => {
      const { data, error } = await supabase
        .from('tenants')
        .select(`
          id,
          user_id,
          full_name,
          category,
          phone,
          property_id,
          tenancies(
            id,
            room_id,
            bed_id,
            status,
            rooms(room_no),
            beds(label)
          )
        `)
        .order('joined_at', { ascending: false });

      if (error) throw error;

      const mapped = ((data || []) as any[]).map((t): TenantRow => {
        const list = Array.isArray(t.tenancies) ? t.tenancies : t.tenancies ? [t.tenancies] : [];
        const tenancy = list.find((x: any) => x.status === 'active') ?? null;
        return {
          id: t.id,
          user_id: t.user_id ?? null,
          full_name: t.full_name,
          category: t.category,
          phone: t.phone,
          property_id: t.property_id,
          hasActiveTenancy: Boolean(tenancy),
          room_no: tenancy?.rooms?.room_no ?? null,
          bed_label: tenancy?.beds?.label ?? null,
          current_bed_id: tenancy?.bed_id ?? null,
        };
      });

      // Show approved tenants waiting for a bed first so they are easy to find.
      return mapped.sort((a, b) => Number(a.hasActiveTenancy) - Number(b.hasActiveTenancy));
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

  const [lastActionMode, setLastActionMode] = useState<'assign' | 'reallocate' | null>(null);

  const reallocateMutation = useMutation({
    mutationFn: async () => {
      if (!selectedTenant || !selectedRoom || !selectedBed) {
        throw new Error('Select tenant, room, and bed first');
      }

      const tenantId = selectedTenant.id;
      const newBedId = selectedBed.id;

      // 1. Refuse to move/assign into a bed that still has a live allocation.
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

      // 2. Check whether the tenant already has an active tenancy.
      const { data: tenancy, error: tenancyError } = await supabase
        .from('tenancies')
        .select('id, room_id, bed_id')
        .eq('tenant_id', tenantId)
        .eq('status', 'active')
        .maybeSingle();

      if (tenancyError) throw new Error(friendlyDbError(tenancyError));

      // ── Initial assignment for an approved tenant without a bed ──
      if (!tenancy) {
        const today = new Date();
        const { data: createdTenancy, error: createError } = await supabase
          .from('tenancies')
          .insert({
            tenant_id: tenantId,
            property_id: selectedTenant.property_id,
            room_id: selectedRoom.id,
            bed_id: newBedId,
            monthly_rent: selectedRoom.monthly_rent || 800000,
            deposit_paid: selectedRoom.deposit_amt || 0,
            check_in_date: today.toISOString().split('T')[0],
            due_day: today.getDate(),
            status: 'active',
            created_by: user?.id,
          } as any)
          .select('id')
          .single();

        if (createError) throw new Error(friendlyDbError(createError));

        const { error: rpcError } = await supabase.rpc('assign_bed_atomic', {
          p_bed_id: newBedId,
          p_tenancy_id: createdTenancy.id,
          p_allocated_by: user?.id,
        });

        if (rpcError) {
          const { error: allocErr } = await supabase.from('bed_allocations').insert({
            bed_id: newBedId,
            tenancy_id: createdTenancy.id,
            allocated_by: user?.id,
          });
          if (allocErr) {
            await supabase.from('tenancies').delete().eq('id', createdTenancy.id);
            throw new Error(friendlyDbError(allocErr));
          }
          await supabase.from('beds').update({ status: 'occupied' }).eq('id', newBedId);
        }

        try {
          await supabase.from('audit_events').insert({
            actor_id: user?.id,
            action: 'ASSIGN_BED',
            table_name: 'tenancies',
            record_id: createdTenancy.id,
            new_data: {
              tenant_id: tenantId,
              room_id: selectedRoom.id,
              bed_id: newBedId,
              due_day: today.getDate(),
            },
          });
        } catch { /* non-fatal */ }

        if (selectedTenant.user_id) {
          try {
            const { sendNotification } = await import('../../src/services/messaging');
            await sendNotification({
              userId: selectedTenant.user_id,
              type: 'approval',
              title: 'Room & Bed Assigned',
              body: `You have been allotted Room ${selectedRoom.room_no}, Bed ${selectedBed.label}.`,
              data: { room_id: selectedRoom.id, bed_id: newBedId },
            });
          } catch { /* non-fatal */ }
        }

        return { mode: 'assign' as const, tenantId, newBedId };
      }

      if (tenancy.bed_id === newBedId) throw new Error('The tenant is already in this bed.');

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

      if (selectedTenant.user_id) {
        try {
          const { sendNotification } = await import('../../src/services/messaging');
          await sendNotification({
            userId: selectedTenant.user_id,
            type: 'notice',
            title: 'Room Reallocated',
            body: `Your room has been updated to Room ${selectedRoom.room_no}, Bed ${selectedBed.label}.`,
            data: { room_id: selectedRoom.id, bed_id: newBedId },
          });
        } catch { /* non-fatal */ }
      }

      return { mode: 'reallocate' as const, tenantId, newBedId };
    },
    onSuccess: async (result) => {
      const movedTenant = selectedTenant?.full_name ?? 'Tenant';
      const destRoom = selectedRoom?.room_no ?? '';
      const destBed = selectedBed?.label ?? '';
      const isAssign = result?.mode === 'assign';
      setLastActionMode(result?.mode ?? 'reallocate');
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
          title: isAssign ? 'Bed assigned' : 'Room reallocated',
          body: isAssign
            ? `${movedTenant} was assigned to room ${destRoom}, bed ${destBed}.`.trim()
            : `${movedTenant} was moved to room ${destRoom}, bed ${destBed}.`.trim(),
          action: isAssign ? 'OWNER_ASSIGN_BED' : 'OWNER_REALLOCATE_ROOM',
          tableName: 'tenancies',
          skipAudit: true,
        });
      } catch { /* non-fatal */ }
    },
    onError: (err: any) => {
      // Surface the failure in the UI instead of silently closing.
      setMutationError(err?.message ?? 'Could not update room allotment.');
    },
  });

  const filteredTenants = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return tenants || [];
    return (tenants || []).filter(
      (t) =>
        t.full_name.toLowerCase().includes(q) ||
        (t.room_no || '').toLowerCase().includes(q) ||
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
        title="Assign & Reallocate Room"
        subtitle={
          selectedTenant
            ? `${selectedTenant.hasActiveTenancy ? 'Moving' : 'Assigning bed for'} ${selectedTenant.full_name}`
            : 'Assign a bed or move a tenant to a new room'
        }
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
                title={search ? 'No Matching Tenants' : 'No Approved Tenants Yet'}
                description={
                  search
                    ? 'Try a different name, phone or room.'
                    : 'Approve a tenant registration under Approvals first — then assign or reallocate their room here.'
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
                    setLastActionMode(null);
                  }}
                >
                  <View style={{ flex: 1 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: Spacing.xs }}>
                      <Text style={[styles.rowTitle, { color: theme.text }]}>{tenant.full_name}</Text>
                      <Badge
                        label={tenant.hasActiveTenancy ? 'ACTIVE' : 'NEEDS BED'}
                        status={tenant.hasActiveTenancy ? 'approved' : 'pending'}
                        size="sm"
                      />
                    </View>
                    <Text style={[styles.rowMeta, { color: theme.textSecondary }]}>
                      {tenant.category?.toUpperCase()} ·{' '}
                      {tenant.hasActiveTenancy
                        ? `Room ${tenant.room_no || '—'} · Bed ${tenant.bed_label || '—'}`
                        : 'No bed assigned yet'}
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
                  {selectedTenant.hasActiveTenancy
                    ? `Room ${selectedTenant.room_no || '—'} · Bed ${selectedTenant.bed_label || '—'}`
                    : 'Approved tenant — no bed assigned yet'}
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
                  ? (selectedTenant.hasActiveTenancy ? 'Reallocating...' : 'Assigning...')
                  : selectedBed
                    ? `${selectedTenant.hasActiveTenancy ? 'Move' : 'Assign'} to Room ${selectedRoom.room_no}, Bed ${selectedBed.label}`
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

        {lastActionMode ? (
          <View style={[styles.successBanner, { backgroundColor: theme.success + '20', borderColor: theme.success }]}>
            <Text style={{ color: theme.text, fontFamily: Typography.fontFamily.medium, fontSize: Typography.size.sm }}>
              {lastActionMode === 'assign' ? '✅ Room and bed assigned successfully.' : '✅ Tenant moved successfully.'}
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
