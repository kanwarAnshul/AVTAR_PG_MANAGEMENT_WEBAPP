import { Redirect, Tabs, router, usePathname } from 'expo-router';
import { useEffect, useState } from 'react';
import { View, TouchableOpacity, StyleSheet } from 'react-native';
import Text from '../../src/components/ui/AppText';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useQueryClient } from '@tanstack/react-query';
import { Colors, Typography, Spacing } from '../../src/constants/theme';
import { useThemeStore } from '../../src/stores/themeStore';
import { useNotificationStore } from '../../src/stores/notificationStore';
import { useAuthStore } from '../../src/stores/authStore';
import { useI18n } from '../../src/hooks/useI18n';
import { PortalSidebar, SidebarItem } from '../../src/components/ui/PortalSidebar';
import { LoadingView } from '../../src/components/ui';

export const unstable_settings = { anchor: 'home' };

export default function WardenLayout() {
  const { isDark } = useThemeStore();
  const theme = isDark ? Colors.dark : Colors.light;
  const { session, isInitialized, user, role, profile, signOut, refreshProfile } = useAuthStore();
  const { unreadCount, fetchNotifications, subscribeToNotifications } = useNotificationStore();
  const { t } = useI18n();
  const queryClient = useQueryClient();
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    if (user) {
      fetchNotifications(user.id);
      const unsub = subscribeToNotifications(user.id);
      return unsub;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  useEffect(() => {
    if (session && !role) {
      refreshProfile();
    }
  }, [session, role, refreshProfile]);

  // Deep links bypass app/index.tsx, so every portal enforces its own guard:
  // wait for the stored session to restore, then require a signed-in user.
  if (!isInitialized) return <LoadingView message="Starting AVTAR PG..." />;
  if (!session) return <Redirect href="/(auth)/welcome" />;
  if (!role) return <LoadingView message="Verifying access..." />;

  if (role !== 'warden') return <Redirect href="/" />;

  const onRefresh = async () => {
    setRefreshing(true);
    try {
      await queryClient.invalidateQueries();
      if (user) await fetchNotifications(user.id);
    } finally { setRefreshing(false); }
  };

  const nav = (path: string) => router.push(path as any);
  const isActive = (key: string) => pathname === `/warden/${key}` || pathname === `/warden/${key}/`;
  const items: SidebarItem[] = [
    { key: 'home', label: t('home'), icon: '🏠', active: isActive('home'), onPress: () => nav('/warden/home') },
    { key: 'approvals', label: t('approvals'), icon: '✅', active: isActive('approvals'), onPress: () => nav('/warden/approvals') },
    { key: 'complaints', label: t('complaints'), icon: '🔧', active: isActive('complaints'), onPress: () => nav('/warden/complaints') },
    { key: 'dues', label: t('dues'), icon: '💰', active: isActive('dues'), onPress: () => nav('/warden/dues') },
    { key: 'presence', label: t('presence'), icon: '📍', active: isActive('presence'), onPress: () => nav('/warden/presence') },
    { key: 'requests', label: t('requests'), icon: '📝', active: isActive('requests'), onPress: () => nav('/warden/requests') },
    { key: 'beds', label: t('beds'), icon: '🛏️', active: isActive('beds'), onPress: () => nav('/warden/beds') },
    { key: 'notices', label: t('notices'), icon: '📢', active: isActive('notices'), onPress: () => nav('/warden/notices') },
    { key: 'profile', label: t('profile'), icon: '👤', active: isActive('profile'), badge: unreadCount > 0 ? unreadCount : undefined, onPress: () => nav('/warden/profile') },
  ];

  return (
    <View style={{ flex: 1, backgroundColor: theme.background }}>
      <SafeAreaView edges={['top']} style={{ backgroundColor: theme.card }}>
        <View style={[styles.topBar, { backgroundColor: theme.card, borderBottomColor: theme.border }]}>
          <TouchableOpacity onPress={() => setMenuOpen(true)} style={styles.menuBtn}><Text style={[styles.menuIcon, { color: theme.text }]}>☰</Text></TouchableOpacity>
          <View style={{ flex: 1 }}>
            <Text style={[styles.topTitle, { color: theme.text }]} numberOfLines={1}>AVTAR PG</Text>
            <Text style={[styles.topSub, { color: theme.textSecondary }]} numberOfLines={1}>{t('wardenPortal')}</Text>
          </View>
          <TouchableOpacity onPress={onRefresh} style={styles.menuBtn}><Text style={[styles.menuIcon, { color: theme.primary }]}>{refreshing ? '…' : '⟳'}</Text></TouchableOpacity>
          <TouchableOpacity onPress={() => router.push('/notifications' as any)} style={styles.menuBtn}>
            <Text style={[styles.menuIcon, { color: theme.text }]}>🔔</Text>
            {unreadCount > 0 ? <View style={styles.badge}><Text style={styles.badgeText}>{unreadCount > 99 ? '99+' : unreadCount}</Text></View> : null}
          </TouchableOpacity>
        </View>
      </SafeAreaView>
      <PortalSidebar visible={menuOpen} onClose={() => setMenuOpen(false)} title={profile?.full_name || t('wardenPortal')} subtitle={profile?.email || ''} items={items} footer={<TouchableOpacity onPress={() => { setMenuOpen(false); signOut(); }} style={styles.logoutBtn}><Text style={styles.logoutText}>Logout</Text></TouchableOpacity>} />
      <Tabs screenOptions={{ headerShown: false, tabBarStyle: { display: 'none' } }}>
        <Tabs.Screen name="home" />
        <Tabs.Screen name="approvals" />
        <Tabs.Screen name="complaints" />
        <Tabs.Screen name="dues" />
        <Tabs.Screen name="presence" />
        <Tabs.Screen name="requests" />
        <Tabs.Screen name="beds" />
        <Tabs.Screen name="notices" />
        <Tabs.Screen name="profile" />
      </Tabs>
    </View>
  );
}

const styles = StyleSheet.create({
  topBar: { height: 56, flexDirection: 'row', alignItems: 'center', paddingHorizontal: Spacing.sm, borderBottomWidth: 1 },
  menuBtn: { width: 42, height: 42, alignItems: 'center', justifyContent: 'center' },
  menuIcon: { fontSize: 22 },
  topTitle: { fontFamily: Typography.fontFamily.bold, fontSize: Typography.size.base },
  topSub: { fontFamily: Typography.fontFamily.regular, fontSize: 11 },
  badge: { position: 'absolute', top: 4, right: 2, backgroundColor: Colors.error, minWidth: 18, height: 18, borderRadius: 9, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 },
  badgeText: { color: '#FFF', fontSize: 9, fontFamily: Typography.fontFamily.bold },
  logoutBtn: { backgroundColor: Colors.error + '15', padding: Spacing.md, borderRadius: 10, alignItems: 'center' },
  logoutText: { color: Colors.error, fontFamily: Typography.fontFamily.semiBold, fontSize: Typography.size.sm },
});
