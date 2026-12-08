import React, { useEffect } from 'react';
import { View, StyleSheet, ScrollView, RefreshControl, TouchableOpacity } from 'react-native';
import Text from '../src/components/ui/AppText';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Colors, Typography, Spacing, BorderRadius } from '../src/constants/theme';
import { useThemeStore } from '../src/stores/themeStore';
import { useAuthStore } from '../src/stores/authStore';
import { useNotificationStore } from '../src/stores/notificationStore';
import { Card } from '../src/components/ui/Card';
import { Badge } from '../src/components/ui/Badge';
import { Button } from '../src/components/ui/Button';
import { ScreenHeader, EmptyState } from '../src/components/ui';
import { formatDate } from '../src/utils/helpers';

const ICONS: Record<string, string> = {
  approval: '✅',
  rejection: '⛔',
  rent_due: '💰',
  rent_paid: '🧾',
  complaint_update: '🛠️',
  notice: '📢',
  checkout: '🚪',
  fine: '⚠️',
  emergency: '🚨',
  invite: '✉️',
  presence: '📍',
  message: '💬',
  request_update: '🔄',
};

export default function NotificationsScreen() {
  const { isDark } = useThemeStore();
  const theme = isDark ? Colors.dark : Colors.light;
  const { user } = useAuthStore();
  const {
    notifications,
    unreadCount,
    isLoading,
    fetchNotifications,
    markAsRead,
    markAllAsRead,
    subscribeToNotifications,
  } = useNotificationStore();

  useEffect(() => {
    if (!user?.id) return;
    fetchNotifications(user.id);
    const unsubscribe = subscribeToNotifications(user.id);
    return unsubscribe;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: theme.background }]}>
      <ScreenHeader
        title="Notifications"
        subtitle={unreadCount > 0 ? `${unreadCount} unread · updates arrive live` : 'All caught up · updates arrive live'}
      />
      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={
          <RefreshControl
            refreshing={isLoading}
            onRefresh={() => { if (user?.id) fetchNotifications(user.id); }}
            tintColor={theme.primary}
          />
        }
      >
        {unreadCount > 0 && (
          <Button
            title={`Mark all as read (${unreadCount})`}
            variant="secondary"
            size="sm"
            onPress={() => user?.id && markAllAsRead(user.id)}
            style={styles.markAll}
          />
        )}

        {notifications.length === 0 ? (
          <EmptyState
            icon="🔔"
            title="No notifications yet"
            description="Approvals, payments, notices, presence and emergency alerts will appear here the moment they are sent."
          />
        ) : (
          notifications.map((n) => (
            <TouchableOpacity
              key={n.id}
              activeOpacity={0.75}
              onPress={() => !n.is_read && markAsRead(n.id)}
            >
              <Card
                style={[
                  styles.card,
                  !n.is_read && { borderLeftWidth: 3, borderLeftColor: theme.primary },
                  { backgroundColor: n.is_read ? theme.card : theme.surfaceAlt },
                ]}
              >
                <View style={styles.row}>
                  <Text style={styles.icon}>{ICONS[n.type] ?? '🔔'}</Text>
                  <View style={{ flex: 1 }}>
                    <View style={styles.titleRow}>
                      <Text style={[styles.title, { color: theme.text }]} numberOfLines={1}>
                        {n.title}
                      </Text>
                      <Badge
                        label={n.type.replace(/_/g, ' ')}
                        status={n.type === 'emergency' || n.type === 'rejection' ? 'rejected' : 'approved'}
                        size="sm"
                      />
                    </View>
                    <Text style={[styles.body, { color: theme.textSecondary }]}>{n.body}</Text>
                    <Text style={[styles.date, { color: theme.textMuted }]}>
                      {formatDate(n.created_at)}
                      {!n.is_read ? '  ·  unread' : ''}
                    </Text>
                  </View>
                </View>
              </Card>
            </TouchableOpacity>
          ))
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  scroll: { padding: Spacing.base, paddingBottom: Spacing['3xl'] },
  markAll: { marginBottom: Spacing.md },
  card: { marginBottom: Spacing.sm, padding: Spacing.base, borderRadius: BorderRadius.md },
  row: { flexDirection: 'row', alignItems: 'flex-start' },
  icon: { fontSize: 22, marginRight: Spacing.sm },
  titleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { fontFamily: Typography.fontFamily.bold, fontSize: Typography.size.sm, flex: 1, marginRight: Spacing.xs },
  body: { fontFamily: Typography.fontFamily.regular, fontSize: Typography.size.xs, marginTop: 4, lineHeight: 18 },
  date: { fontFamily: Typography.fontFamily.regular, fontSize: 10, marginTop: 6 },
});
