import React, { useEffect, useState } from 'react';
import { View, StyleSheet, ScrollView, RefreshControl, Alert, Modal, Image, TouchableOpacity } from 'react-native';
import Text from '../../src/components/ui/AppText';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import * as ImagePicker from 'expo-image-picker';
import { supabase, isSupabaseConfigured, uploadFile, getSignedUrl } from '../../src/lib/supabase';
import { Colors, Typography, Spacing, BorderRadius } from '../../src/constants/theme';
import { useThemeStore } from '../../src/stores/themeStore';
import { useAuthStore } from '../../src/stores/authStore';
import { formatCurrency, friendlyDbError } from '../../src/utils/helpers';
import { Card } from '../../src/components/ui/Card';
import { Badge } from '../../src/components/ui/Badge';
import { Button } from '../../src/components/ui/Button';
import { Input } from '../../src/components/ui/Input';
import { ScreenHeader, EmptyState, LoadingView } from '../../src/components/ui';

const BHK_OPTIONS = ['studio', '1bhk', '2bhk', '3bhk', 'other'] as const;
const PHOTO_BUCKET = 'property_photos';

type PendingPhoto = { uri: string; type: string; name: string };

export default function OwnerRoomsScreen() {
  const { isDark } = useThemeStore();
  const theme = isDark ? Colors.dark : Colors.light;
  const { user } = useAuthStore();
  const queryClient = useQueryClient();

  const [modalVisible, setModalVisible] = useState(false);
  const [editingRoomId, setEditingRoomId] = useState<string | null>(null);
  const [chosenPropertyId, setChosenPropertyId] = useState<string | null>(null);
  const [roomNo, setRoomNo] = useState('');
  const [floor, setFloor] = useState('0');
  const [sharing, setSharing] = useState('2');
  const [bhk, setBhk] = useState<string>('1bhk');
  const [location, setLocation] = useState('');
  const [rent, setRent] = useState('');
  const [deposit, setDeposit] = useState('');
  const [newPhotos, setNewPhotos] = useState<PendingPhoto[]>([]);
  const [existingPhotos, setExistingPhotos] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);

  const [propertyModalVisible, setPropertyModalVisible] = useState(false);
  const [editingPropertyId, setEditingPropertyId] = useState<string | null>(null);
  const [propertyName, setPropertyName] = useState('');
  const [propertyAddress, setPropertyAddress] = useState('');
  const [propertyCity, setPropertyCity] = useState('');
  const [newPropertyPhotos, setNewPropertyPhotos] = useState<PendingPhoto[]>([]);
  const [existingPropertyPhotos, setExistingPropertyPhotos] = useState<string[]>([]);
  const [propertySaving, setPropertySaving] = useState(false);

  const [photoUrls, setPhotoUrls] = useState<Record<string, string>>({});

  const { data, isLoading, refetch, isRefetching } = useQuery({
    queryKey: ['owner-rooms-list'],
    queryFn: async () => {
      const { data: properties, error: pError } = await supabase
        .from('properties')
        .select('*')
        .order('created_at');
      if (pError) throw pError;
      const propertyIds = (properties || []).map((p: any) => p.id);
      let rooms: any[] = [];
      let beds: any[] = [];
      if (propertyIds.length) {
        // One nested query instead of rooms-then-beds round trips.
        const r = await supabase
          .from('rooms')
          .select('*, beds(id, room_id, label, status)')
          .in('property_id', propertyIds)
          .order('room_no');
        if (r.error) throw r.error;
        rooms = (r.data || []).map((room: any) => {
          const { beds: roomBeds, ...rest } = room;
          beds.push(...(roomBeds || []));
          return rest;
        });
      }
      return { properties: properties || [], rooms, beds };
    },
  });

  const properties = data?.properties || [];
  const rooms = data?.rooms || [];
  const beds = data?.beds || [];

  // Derived selection â€” no state sync in an effect (avoids cascading renders).
  const selectedPropertyId =
    chosenPropertyId && properties.some((p: any) => p.id === chosenPropertyId)
      ? chosenPropertyId
      : properties[0]?.id ?? null;

  useEffect(() => {
    let alive = true;
    const paths = [
      ...rooms.flatMap((r: any) => r.photo_urls || []),
      ...properties.flatMap((p: any) => p.photo_urls || []),
    ].filter(Boolean) as string[];
    if (!paths.length || !isSupabaseConfigured) return;
    Promise.all(
      paths.map(async (path) => {
        try {
          return [path, await getSignedUrl(PHOTO_BUCKET, path, 3600)] as const;
        } catch {
          return [path, ''] as const;
        }
      })
    ).then((pairs) => {
      if (alive) setPhotoUrls(Object.fromEntries(pairs.filter(([, url]) => Boolean(url))));
    });
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data]);

  const pickPhotos = async (setter: (photos: PendingPhoto[]) => void) => {
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsMultipleSelection: true,
      quality: 0.6,
    });
    if (!res.canceled) {
      setter(
        res.assets.map((a) => ({
          uri: a.uri,
          type: 'image/jpeg',
          name: a.fileName || `photo_${Date.now()}.jpg`,
        }))
      );
    }
  };

  const uploadPhotos = async (photos: PendingPhoto[], prefix: string): Promise<string[]> => {
    const paths: string[] = [];
    for (let i = 0; i < photos.length; i += 1) {
      const safeName = photos[i].name.replace(/[^a-zA-Z0-9._-]/g, '_');
      const path = `${prefix}/${Date.now()}_${i}_${safeName}`;
      await uploadFile(PHOTO_BUCKET, path, photos[i]);
      paths.push(path);
    }
    return paths;
  };

  const openRoomModal = (room?: any) => {
    setEditingRoomId(room?.id ?? null);
    setChosenPropertyId(room?.property_id ?? selectedPropertyId ?? properties[0]?.id ?? null);
    setRoomNo(room?.room_no ?? '');
    setFloor(String(room?.floor ?? 0));
    setSharing(String(room?.sharing_type ?? 2));
    setBhk(room?.category ?? '1bhk');
    setLocation(room?.location ?? '');
    setRent(room ? String((room.monthly_rent ?? 0) / 100) : '');
    setDeposit(room ? String((room.deposit_amt ?? 0) / 100) : '');
    setExistingPhotos(room?.photo_urls ?? []);
    setNewPhotos([]);
    setModalVisible(true);
  };

  const openPropertyModal = (property?: any) => {
    setEditingPropertyId(property?.id ?? null);
    setPropertyName(property?.name ?? '');
    setPropertyAddress(property?.address ?? '');
    setPropertyCity(property?.city ?? '');
    setExistingPropertyPhotos(property?.photo_urls ?? []);
    setNewPropertyPhotos([]);
    setPropertyModalVisible(true);
  };

  const saveRoomMutation = useMutation({
    mutationFn: async () => {
      if (!roomNo.trim()) throw new Error('Room number is required');
      if (!rent.trim() || Number.isNaN(Number(rent))) throw new Error('Monthly rent is required');
      if (!selectedPropertyId) throw new Error('Select a property first.');
      setSaving(true);

      const uploaded = newPhotos.length ? await uploadPhotos(newPhotos, selectedPropertyId) : [];
      const photoUrls = [...existingPhotos, ...uploaded];
      const sharingCount = parseInt(sharing, 10) || 1;
      const values = {
        property_id: selectedPropertyId,
        room_no: roomNo.trim(),
        floor: parseInt(floor, 10) || 0,
        sharing_type: sharingCount,
        monthly_rent: Math.round(parseFloat(rent) * 100),
        deposit_amt: Math.round((parseFloat(deposit) || 0) * 100),
        category: bhk,
        location: location.trim() || null,
        photo_urls: photoUrls,
      };

      let roomId = editingRoomId;
      if (editingRoomId) {
        const { error } = await supabase.from('rooms').update(values).eq('id', editingRoomId);
        if (error) throw new Error(friendlyDbError(error));

        // Grow the bed set when sharing increases. Never delete occupied beds.
        const { data: currentBeds } = await supabase.from('beds').select('id, label, status').eq('room_id', editingRoomId);
        const activeBedIds = (await supabase
          .from('tenancies')
          .select('bed_id')
          .eq('room_id', editingRoomId)
          .eq('status', 'active')).data?.map((t: any) => t.bed_id) ?? [];
        const removable = (currentBeds || []).filter(
          (b: any) => b.status === 'available' && !activeBedIds.includes(b.id)
        );
        const missing = sharingCount - (currentBeds?.length ?? 0);
        if (missing > 0) {
          const existingLabels = new Set((currentBeds || []).map((b: any) => b.label));
          const rows = [];
          for (let i = 1; i <= missing; i += 1) {
            let label = `Bed ${(currentBeds?.length ?? 0) + i}`;
            let suffix = 1;
            while (existingLabels.has(label)) { label = `Bed ${(currentBeds?.length ?? 0) + i + suffix}`; suffix += 1; }
            existingLabels.add(label);
            rows.push({ room_id: editingRoomId, label, status: 'available' as const });
          }
          const { error: bedError } = await supabase.from('beds').insert(rows);
          if (bedError) throw new Error(friendlyDbError(bedError));
        } else if (missing < 0) {
          const toRemove = removable.slice(0, Math.abs(missing)).map((b: any) => b.id);
          if (toRemove.length) {
            const { error: bedError } = await supabase.from('beds').delete().in('id', toRemove);
            if (bedError) throw new Error(friendlyDbError(bedError));
          }
        }
      } else {
        const { data: room, error } = await supabase.from('rooms').insert(values).select().single();
        if (error) throw new Error(friendlyDbError(error));
        roomId = (room as any).id;
        const bedRows = Array.from({ length: sharingCount }, (_, i) => ({
          room_id: roomId,
          label: `Bed ${i + 1}`,
          status: 'available' as const,
        }));
        const { error: bedError } = await supabase.from('beds').insert(bedRows);
        if (bedError) throw new Error(friendlyDbError(bedError));
      }

      try {
        await supabase.from('audit_events').insert({
          actor_id: user?.id,
          action: editingRoomId ? 'OWNER_EDIT_ROOM' : 'OWNER_ADD_ROOM',
          table_name: 'rooms',
          record_id: roomId,
        });
      } catch { /* non-fatal audit */ }
    },
    onSuccess: async () => {
      const wasEdit = !!editingRoomId;
      const savedRoomNo = roomNo.trim();
      setSaving(false);
      setModalVisible(false);
      queryClient.invalidateQueries({ queryKey: ['owner-rooms-list'] });
      queryClient.invalidateQueries({ queryKey: ['owner-overall-stats'] });
      Alert.alert('Saved', wasEdit ? 'Room details and photos updated.' : 'Room and its beds are now live for allocation.');
      try {
        const { notifyOwnerAction } = await import('../../src/services/messaging');
        const ownerEmail = (user as any)?.email ?? (await supabase.auth.getUser()).data.user?.email ?? null;
        await notifyOwnerAction({
          actorId: user?.id ?? '',
          ownerEmail,
          title: wasEdit ? 'Room updated' : 'New room added',
          body: `Room ${savedRoomNo || ''} was ${wasEdit ? 'updated' : 'added'} in the owner portal.`.trim(),
          action: wasEdit ? 'OWNER_EDIT_ROOM' : 'OWNER_ADD_ROOM',
          tableName: 'rooms',
          skipAudit: true,
        });
      } catch { /* non-fatal */ }
    },
    onError: (err: any) => {
      setSaving(false);
      Alert.alert('Save Failed', err?.message ?? 'Could not save room');
    },
  });

  const savePropertyMutation = useMutation({
    mutationFn: async () => {
      if (!propertyName.trim() || !propertyAddress.trim()) throw new Error('Property name and address are required');
      if (!user?.id) throw new Error('You must be signed in as the Super Admin.');
      setPropertySaving(true);
      let propertyId = editingPropertyId;
      if (editingPropertyId) {
        const { error } = await supabase.from('properties').update({
          name: propertyName.trim(),
          address: propertyAddress.trim(),
          city: propertyCity.trim() || null,
        }).eq('id', editingPropertyId);
        if (error) throw new Error(friendlyDbError(error));
      } else {
        const { data: created, error } = await supabase
          .from('properties')
          .insert({
            owner_id: user.id,
            name: propertyName.trim(),
            address: propertyAddress.trim(),
            city: propertyCity.trim() || null,
            photo_urls: [],
          })
          .select()
          .single();
        if (error) throw new Error(friendlyDbError(error));
        propertyId = (created as any).id;
      }

      // Upload AFTER the property exists: the private bucket policy only
      // accepts paths whose first folder is a property owned by the owner.
      const uploaded = newPropertyPhotos.length
        ? await uploadPhotos(newPropertyPhotos, propertyId!)
        : [];
      const { error: photoError } = await supabase
        .from('properties')
        .update({ photo_urls: [...existingPropertyPhotos, ...uploaded] })
        .eq('id', propertyId!);
      if (photoError) throw new Error(friendlyDbError(photoError));
      setChosenPropertyId(propertyId);
    },
    onSuccess: async () => {
      const wasEdit = !!editingPropertyId;
      const savedPropertyName = propertyName.trim();
      setPropertySaving(false);
      setPropertyModalVisible(false);
      queryClient.invalidateQueries({ queryKey: ['owner-rooms-list'] });
      queryClient.invalidateQueries({ queryKey: ['owner-overall-stats'] });
      Alert.alert('Saved', wasEdit ? 'Property details and images updated.' : 'Property created. Now add rooms to it.');
      try {
        const { notifyOwnerAction } = await import('../../src/services/messaging');
        const ownerEmail = (user as any)?.email ?? (await supabase.auth.getUser()).data.user?.email ?? null;
        await notifyOwnerAction({
          actorId: user?.id ?? '',
          ownerEmail,
          title: wasEdit ? 'Property updated' : 'New property added',
          body: `Property ${savedPropertyName || ''} was ${wasEdit ? 'updated' : 'created'} in the owner portal.`.trim(),
          action: wasEdit ? 'OWNER_EDIT_PROPERTY' : 'OWNER_ADD_PROPERTY',
          tableName: 'properties',
        });
      } catch { /* non-fatal */ }
    },
    onError: (err: any) => {
      setPropertySaving(false);
      Alert.alert('Save Failed', err?.message ?? 'Could not save property');
    },
  });

  const toggleActiveMutation = useMutation({
    mutationFn: async (room: any) => {
      const { error } = await supabase.from('rooms').update({ is_active: !room.is_active }).eq('id', room.id);
      if (error) throw new Error(friendlyDbError(error));
    },
    onSuccess: async (_data, room) => {
      queryClient.invalidateQueries({ queryKey: ['owner-rooms-list'] });
      try {
        const { notifyOwnerAction } = await import('../../src/services/messaging');
        const ownerEmail = (user as any)?.email ?? (await supabase.auth.getUser()).data.user?.email ?? null;
        const nowActive = !room.is_active;
        await notifyOwnerAction({
          actorId: user?.id ?? '',
          ownerEmail,
          title: nowActive ? 'Room activated' : 'Room deactivated',
          body: `Room ${room.room_no ?? ''} was ${nowActive ? 'activated' : 'deactivated'} in the owner portal.`.trim(),
          action: 'OWNER_TOGGLE_ROOM',
          tableName: 'rooms',
          recordId: room.id ?? null,
          data: { is_active: nowActive },
        });
      } catch { /* non-fatal */ }
    },
    onError: (err: any) => Alert.alert('Error', err?.message ?? 'Could not update room'),
  });

  const removePhoto = (path: string, kind: 'room' | 'property') => {
    const update = kind === 'room' ? setExistingPhotos : setExistingPropertyPhotos;
    update((current) => current.filter((p) => p !== path));
    supabase.storage.from(PHOTO_BUCKET).remove([path]).then(({ error }) => {
      if (error) console.warn('[photos] remove failed:', error.message);
    });
  };

  if (isLoading) return <LoadingView message="Loading rooms inventory..." />;

  const propertyNameById = (id?: string | null) => properties.find((p: any) => p.id === id)?.name ?? 'Property';
  const bedsByRoom = (roomId: string) => beds.filter((b: any) => b.room_id === roomId).length;

  const PhotoStrip = ({ paths }: { paths: string[] }) =>
    paths.length ? (
      <ScrollView horizontal style={styles.photoStrip}>
        {paths.map((path) => (
          <View key={path} style={styles.photoThumbWrap}>
            {photoUrls[path] ? (
              <Image source={{ uri: photoUrls[path] }} style={styles.photoThumb} resizeMode="cover" />
            ) : (
              <View style={[styles.photoThumb, { backgroundColor: theme.surfaceAlt }]} />
            )}
          </View>
        ))}
      </ScrollView>
    ) : null;

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: theme.background }]}>
      <ScreenHeader
        title="Rooms & Inventory"
        subtitle={`${properties.length} ${properties.length === 1 ? 'property' : 'properties'} | ${rooms.length} rooms | tap Edit to update`}
        right={
          <View style={styles.headerBtns}>
            <Button title="+ Property" size="sm" fullWidth={false} variant="secondary" onPress={() => openPropertyModal()} />
            <Button
              title="+ Add Room"
              size="sm"
              fullWidth={false}
              onPress={() => {
                if (properties.length === 0) {
                  Alert.alert('Create a property first', 'Rooms must belong to a property.', [
                    { text: 'Later', style: 'cancel' },
                    { text: 'Create Property', onPress: () => openPropertyModal() },
                  ]);
                  return;
                }
                openRoomModal();
              }}
            />
          </View>
        }
      />
      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={() => { refetch(); }} tintColor={theme.primary} />}
      >
        {properties.length === 0 ? (
          <EmptyState
            icon="🏢"
            title="Set Up Your Property"
            description="Create your PG/hostel property first, then add rooms, beds and photos."
            action={{ label: 'Create Property', onPress: () => openPropertyModal() }}
          />
        ) : (
          <>
            <Text style={[styles.sectionTitle, { color: theme.text }]}>YOUR PROPERTIES</Text>
            {properties.map((property: any) => (
              <Card key={property.id} style={styles.card}>
                <View style={styles.cardTop}>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.roomNo, { color: theme.text }]}>{property.name}</Text>
                    <Text style={[styles.meta, { color: theme.textSecondary }]}>
                      {property.address}{property.city ? `, ${property.city}` : ''}
                    </Text>
                    <Text style={[styles.meta, { color: theme.textMuted }]}>
                      {rooms.filter((r: any) => r.property_id === property.id).length} rooms | {(property.photo_urls || []).length} photos
                    </Text>
                  </View>
                  <Button title="Edit" size="sm" fullWidth={false} variant="outline" onPress={() => openPropertyModal(property)} />
                </View>
                <PhotoStrip paths={property.photo_urls || []} />
              </Card>
            ))}

            <Text style={[styles.sectionTitle, { color: theme.text, marginTop: Spacing.lg }]}>ROOMS</Text>
            {rooms.length === 0 ? (
              <EmptyState icon="🏠" title="No Rooms Yet" description="Add a room with BHK, rent, location and photos." />
            ) : (
              rooms.map((room: any) => (
                <Card key={room.id} style={styles.card}>
                  <View style={styles.cardTop}>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.roomNo, { color: theme.text }]}>
                        Room {room.room_no} | {(room.category || 'ROOM').toUpperCase()}
                      </Text>
                      <Text style={[styles.meta, { color: theme.textSecondary }]}>
                        {propertyNameById(room.property_id)} | Floor {room.floor} | {room.sharing_type} sharing | {bedsByRoom(room.id)} beds
                      </Text>
                      <Text style={[styles.meta, { color: theme.primary }]}>
                        {formatCurrency(room.monthly_rent)}/mo | Deposit {formatCurrency(room.deposit_amt || 0)}
                      </Text>
                      {room.location ? <Text style={[styles.meta, { color: theme.textMuted }]}>Location: {room.location}</Text> : null}
                    </View>
                    <Badge
                      label={room.is_active ? 'Available' : 'Not Available'}
                      status={room.is_active ? 'approved' : 'rejected'}
                      size="sm"
                    />
                  </View>
                  <PhotoStrip paths={room.photo_urls || []} />
                  <View style={[styles.cardFooter, { borderTopColor: theme.border }]}>
                    <Button title="Edit" size="sm" fullWidth={false} variant="outline" onPress={() => openRoomModal(room)} />
                    <Button
                      title={room.is_active ? 'Mark Not Available' : 'Mark Available'}
                      size="sm"
                      fullWidth={false}
                      variant={room.is_active ? 'secondary' : 'primary'}
                      onPress={() => toggleActiveMutation.mutate(room)}
                    />
                  </View>
                </Card>
              ))
            )}
          </>
        )}
        {!isSupabaseConfigured && (
          <Text style={[styles.demoNote, { color: theme.textMuted }]}>Live data: rooms load directly from your Supabase database.</Text>
        )}
      </ScrollView>

      {/* Property create / edit */}
      <Modal visible={propertyModalVisible} transparent animationType="slide">
        <View style={[styles.modalOverlay, { backgroundColor: theme.overlay }]}>
          <View style={[styles.modalContent, { backgroundColor: theme.card }]}>
            <Text style={[styles.modalTitle, { color: theme.text }]}>
              {editingPropertyId ? 'Edit Property' : 'Create Property'}
            </Text>
            <ScrollView showsVerticalScrollIndicator={false}>
              <Input label="Property Name" value={propertyName} onChangeText={setPropertyName} placeholder="e.g. Avtar Singh PG - Sector 15" required />
              <Input label="Full Address" value={propertyAddress} onChangeText={setPropertyAddress} placeholder="Street, area, landmark" required />
              <Input label="City" value={propertyCity} onChangeText={setPropertyCity} placeholder="e.g. Gurgaon" />
              <Button
                title={newPropertyPhotos.length ? `${newPropertyPhotos.length} new photo(s) - Add More` : 'Pick Property Photos'}
                variant="secondary"
                onPress={() => pickPhotos(setNewPropertyPhotos)}
                style={{ marginTop: Spacing.xs }}
              />
              {existingPropertyPhotos.map((path) => (
                <TouchableOpacity key={path} onPress={() => removePhoto(path, 'property')} style={styles.photoRow}>
                  <Text style={[styles.meta, { color: theme.textSecondary }]}>Photo: {path.split('/').pop()}</Text>
                  <Text style={{ color: theme.error }}>Remove</Text>
                </TouchableOpacity>
              ))}
              {newPropertyPhotos.map((photo, i) => (
                <Text key={`${photo.uri}-${i}`} style={[styles.meta, { color: theme.primary }]}>+ {photo.name}</Text>
              ))}
            </ScrollView>
            <View style={styles.modalBtns}>
              <Button title="Cancel" variant="secondary" onPress={() => setPropertyModalVisible(false)} style={{ flex: 1, marginRight: Spacing.sm }} />
              <Button
                title={editingPropertyId ? 'Save Changes' : 'Create Property'}
                variant="primary"
                onPress={() => savePropertyMutation.mutate()}
                isLoading={propertySaving}
                style={{ flex: 1 }}
              />
            </View>
          </View>
        </View>
      </Modal>

      {/* Room create / edit */}
      <Modal visible={modalVisible} transparent animationType="slide">
        <View style={[styles.modalOverlay, { backgroundColor: theme.overlay }]}>
          <View style={[styles.modalContent, { backgroundColor: theme.card }]}>
            <Text style={[styles.modalTitle, { color: theme.text }]}>
              {editingRoomId ? 'Edit Room' : 'Add Available Room for Rent'}
            </Text>
            <ScrollView showsVerticalScrollIndicator={false}>
              <Text style={[styles.inputLabel, { color: theme.textSecondary }]}>PROPERTY</Text>
              <ScrollView horizontal style={styles.chipRow}>
                {properties.map((p: any) => (
                  <Button
                    key={p.id}
                    title={p.name}
                    size="sm"
                    fullWidth={false}
                    variant={selectedPropertyId === p.id ? 'primary' : 'secondary'}
                    onPress={() => setChosenPropertyId(p.id)}
                  />
                ))}
              </ScrollView>
              <Input label="Room No." value={roomNo} onChangeText={setRoomNo} placeholder="e.g. A-101" required />
              <View style={styles.twoCol}>
                <Input label="Floor" value={floor} onChangeText={setFloor} keyboardType="numeric" containerStyle={{ flex: 1 }} />
                <Input label="Sharing" value={sharing} onChangeText={setSharing} keyboardType="numeric" containerStyle={{ flex: 1 }} />
              </View>
              <Text style={[styles.inputLabel, { color: theme.textSecondary }]}>CATEGORY (BHK)</Text>
              <ScrollView horizontal style={styles.chipRow}>
                {BHK_OPTIONS.map((opt) => (
                  <Button
                    key={opt}
                    title={opt.toUpperCase()}
                    size="sm"
                    fullWidth={false}
                    variant={bhk === opt ? 'primary' : 'secondary'}
                    onPress={() => setBhk(opt)}
                  />
                ))}
              </ScrollView>
              <Input label="Location / Nearby" value={location} onChangeText={setLocation} placeholder="e.g. Near Gate 2" />
              <View style={styles.twoCol}>
                <Input label="Rent Rs./month" value={rent} onChangeText={setRent} keyboardType="numeric" required containerStyle={{ flex: 1 }} />
                <Input label="Deposit Rs." value={deposit} onChangeText={setDeposit} keyboardType="numeric" containerStyle={{ flex: 1 }} />
              </View>
              <Button
                title={newPhotos.length ? `${newPhotos.length} new photo(s) - Add More` : 'Pick Room Photos'}
                variant="secondary"
                onPress={() => pickPhotos(setNewPhotos)}
                style={{ marginTop: Spacing.xs }}
              />
              {existingPhotos.map((path) => (
                <TouchableOpacity key={path} onPress={() => removePhoto(path, 'room')} style={styles.photoRow}>
                  <Text style={[styles.meta, { color: theme.textSecondary }]}>Photo: {path.split('/').pop()}</Text>
                  <Text style={{ color: theme.error }}>Remove</Text>
                </TouchableOpacity>
              ))}
              {newPhotos.map((photo, i) => (
                <Text key={`${photo.uri}-${i}`} style={[styles.meta, { color: theme.primary }]}>+ {photo.name}</Text>
              ))}
            </ScrollView>
            <View style={styles.modalBtns}>
              <Button title="Cancel" variant="secondary" onPress={() => setModalVisible(false)} style={{ flex: 1, marginRight: Spacing.sm }} />
              <Button
                title={editingRoomId ? 'Save Changes' : 'Add Room'}
                variant="primary"
                onPress={() => saveRoomMutation.mutate()}
                isLoading={saving}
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
  headerBtns: { flexDirection: 'row', gap: Spacing.xs },
  sectionTitle: { fontFamily: Typography.fontFamily.semiBold, fontSize: Typography.size.xs, letterSpacing: 1, marginBottom: Spacing.sm },
  card: { padding: Spacing.base, marginBottom: Spacing.md },
  cardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: Spacing.sm },
  roomNo: { fontFamily: Typography.fontFamily.bold, fontSize: Typography.size.base },
  meta: { fontFamily: Typography.fontFamily.regular, fontSize: Typography.size.xs, marginTop: 2 },
  cardFooter: { marginTop: Spacing.sm, borderTopWidth: 1, paddingTop: Spacing.sm, flexDirection: 'row', gap: Spacing.sm },
  demoNote: { fontFamily: Typography.fontFamily.regular, fontSize: Typography.size.xs, textAlign: 'center', marginTop: Spacing.sm },
  photoStrip: { flexDirection: 'row', marginTop: Spacing.sm },
  photoThumbWrap: { marginRight: Spacing.xs, borderRadius: BorderRadius.sm, overflow: 'hidden' },
  photoThumb: { width: 64, height: 64 },
  photoRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: Spacing.xs },
  modalOverlay: { flex: 1, justifyContent: 'flex-end' },
  modalContent: { borderTopLeftRadius: BorderRadius['2xl'], borderTopRightRadius: BorderRadius['2xl'], padding: Spacing.xl, maxHeight: '88%' },
  modalTitle: { fontFamily: Typography.fontFamily.bold, fontSize: Typography.size.xl, marginBottom: Spacing.base },
  twoCol: { flexDirection: 'row', gap: Spacing.sm },
  inputLabel: { fontFamily: Typography.fontFamily.medium, fontSize: Typography.size.xs, marginBottom: Spacing.xs },
  chipRow: { flexDirection: 'row', gap: Spacing.xs, marginBottom: Spacing.sm },
  modalBtns: { flexDirection: 'row', marginTop: Spacing.base },
});

