import { Redirect, Tabs } from 'expo-router';
import { Text } from 'react-native';
import { Colors, Typography } from '../../src/constants/theme';
import { useThemeStore } from '../../src/stores/themeStore';
import { useNotificationStore } from '../../src/stores/notificationStore';
import { useAuthStore } from '../../src/stores/authStore';
import { useEffect } from 'react';

// Deep links into the tenant tabs should keep Home underneath.
export const unstable_settings = { anchor: 'home' };

export default function TenantLayout() {
  const { isDark } = useThemeStore();
  const theme = isDark ? Colors.dark : Colors.light;
  const { user, role } = useAuthStore();
  const { unreadCount, fetchNotifications, subscribeToNotifications } = useNotificationStore();

  useEffect(() => {
    if (user) {
      fetchNotifications(user.id);
      const unsub = subscribeToNotifications(user.id);
      return unsub;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  const TAB_ICON: Record<string, { active: string; inactive: string; label: string }> = {
    home:       { active: '🏠', inactive: '🏠', label: 'Home' },
    rent:       { active: '💰', inactive: '💰', label: 'Rent' },
    complaints: { active: '🛠️', inactive: '🛠️', label: 'Complaints' },
    requests:   { active: '📋', inactive: '📋', label: 'Requests' },
    presence:   { active: '👥', inactive: '👥', label: 'Presence' },
    notices:    { active: '📢', inactive: '📢', label: 'Notices' },
    profile:    { active: '👤', inactive: '👤', label: 'Profile' },
  };

  // Only tenants belong in /tenant. Owners and wardens get routed by role.
  if (role && role !== 'tenant') {
    return <Redirect href="/" />;
  }

  return (
    <Tabs
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarStyle: {
          backgroundColor: theme.tabBar,
          borderTopColor: theme.tabBarBorder,
          borderTopWidth: 1,
          height: 64,
          paddingBottom: 8,
        },
        tabBarActiveTintColor: Colors.primary,
        tabBarInactiveTintColor: theme.textMuted,
        tabBarLabelStyle: {
          fontFamily: Typography.fontFamily.medium,
          fontSize: 10,
        },
        tabBarIcon: ({ focused }) => (
          <Text style={{ fontSize: 22, opacity: focused ? 1 : 0.6 }}>
            {TAB_ICON[route.name]?.active ?? '•'}
          </Text>
        ),
      })}
    >
      <Tabs.Screen name="home" options={{ title: 'Home' }} />
      <Tabs.Screen name="rent" options={{ title: 'Rent' }} />
      <Tabs.Screen name="complaints" options={{ title: 'Complaints' }} />
      <Tabs.Screen name="requests" options={{ title: 'Requests' }} />
      <Tabs.Screen name="presence" options={{ title: 'Presence' }} />
      <Tabs.Screen name="notices" options={{ title: 'Notices' }} />
      <Tabs.Screen
        name="profile"
        options={{
          title: 'Profile',
          tabBarBadge: unreadCount > 0 ? unreadCount : undefined,
        }}
      />
    </Tabs>
  );
}
