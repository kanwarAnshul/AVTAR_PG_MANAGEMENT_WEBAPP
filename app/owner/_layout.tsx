import { Redirect, Tabs } from 'expo-router';
import { Text } from 'react-native';
import { Colors, Typography } from '../../src/constants/theme';
import { useThemeStore } from '../../src/stores/themeStore';
import { useNotificationStore } from '../../src/stores/notificationStore';
import { useAuthStore } from '../../src/stores/authStore';
import { useEffect } from 'react';

// Deep links into the owner tabs should keep Home underneath.
export const unstable_settings = { anchor: 'home' };

export default function OwnerLayout() {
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

  const TAB_ICONS: Record<string, string> = {
    home: '👑',
    wardens: '🛡️',
    approvals: '✅',
    reports: '📊',
    rooms: '🏠',
    tenants: '👥',
    notices: '📢',
    activity: '👁️',
    settings: '⚙️',
    profile: '👤',
  };

  // Role portals are literal URL folders, so guard them: a warden or tenant
  // typing /owner/... must be sent back to their own home instead.
  if (role && role !== 'owner') {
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
            {TAB_ICONS[route.name] ?? '•'}
          </Text>
        ),
      })}
    >
      <Tabs.Screen name="home" options={{ title: 'Overview' }} />
      <Tabs.Screen name="wardens" options={{ title: 'Wardens' }} />
      <Tabs.Screen name="approvals" options={{ title: 'Approvals' }} />
      <Tabs.Screen name="reports" options={{ title: 'Reports' }} />
      <Tabs.Screen name="rooms" options={{ title: 'Rooms' }} />
      <Tabs.Screen name="tenants" options={{ title: 'Tenants' }} />
      <Tabs.Screen name="notices" options={{ title: 'Notices' }} />
      <Tabs.Screen name="activity" options={{ title: 'Activity' }} />
      <Tabs.Screen name="settings" options={{ title: 'Settings' }} />
      {/* Shortcut-only screens: registered in the tab navigator so router.push works,
          but visually removed from the tab bar. `href: null` is not used because
          Expo Router SDK 58 redirects hidden tab routes back to the first tab. */}
      <Tabs.Screen
        name="emergency"
        options={{ title: 'Emergency Alerts', tabBarItemStyle: { display: 'none' } }}
      />
      <Tabs.Screen
        name="former-tenants"
        options={{ title: 'Former Tenants', tabBarItemStyle: { display: 'none' } }}
      />
      <Tabs.Screen
        name="privacy"
        options={{ title: 'Privacy Policy', tabBarItemStyle: { display: 'none' } }}
      />
      <Tabs.Screen
        name="terms"
        options={{ title: 'Terms & Conditions', tabBarItemStyle: { display: 'none' } }}
      />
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
