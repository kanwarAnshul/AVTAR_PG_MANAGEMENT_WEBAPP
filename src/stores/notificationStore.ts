import { create } from 'zustand';
import { Notification } from '../types';
import { supabase } from '../lib/supabase';

interface NotificationState {
  notifications: Notification[];
  unreadCount: number;
  isLoading: boolean;

  fetchNotifications: (userId: string) => Promise<void>;
  markAsRead: (id: string) => Promise<void>;
  markAllAsRead: (userId: string) => Promise<void>;
  addNotification: (notification: Notification) => void;
  subscribeToNotifications: (userId: string) => () => void;
}

// Every component that listens (role layout + notifications screen) needs its
// own realtime channel. Supabase reuses a channel by topic, and calling `.on()`
// after that channel has been subscribed throws, so give each subscription a
// unique topic instead of sharing one name.
let subscriptionSeq = 0;

export const useNotificationStore = create<NotificationState>((set, get) => ({
  notifications: [],
  unreadCount: 0,
  isLoading: false,

  fetchNotifications: async (userId: string) => {
    set({ isLoading: true });
    try {
      const { data, error } = await supabase
        .from('notifications')
        .select('*')
        .eq('user_id', userId)
        .order('created_at', { ascending: false })
        .limit(50);

      if (!error && data) {
        const notifications = data as Notification[];
        set({
          notifications,
          unreadCount: notifications.filter((n) => !n.is_read).length,
        });
      }
    } catch (error) {
      console.error('Fetch notifications error:', error);
    } finally {
      set({ isLoading: false });
    }
  },

  markAsRead: async (id: string) => {
    const wasUnread = get().notifications.some((n) => n.id === id && !n.is_read);
    await supabase
      .from('notifications')
      .update({ is_read: true })
      .eq('id', id);

    set((state) => ({
      notifications: state.notifications.map((n) =>
        n.id === id ? { ...n, is_read: true } : n
      ),
      unreadCount: wasUnread ? Math.max(0, state.unreadCount - 1) : state.unreadCount,
    }));
  },

  markAllAsRead: async (userId: string) => {
    await supabase
      .from('notifications')
      .update({ is_read: true })
      .eq('user_id', userId)
      .eq('is_read', false);

    set((state) => ({
      notifications: state.notifications.map((n) => ({ ...n, is_read: true })),
      unreadCount: 0,
    }));
  },

  addNotification: (notification: Notification) => {
    set((state) => {
      const exists = state.notifications.some((n) => n.id === notification.id);
      const notifications = exists
        ? state.notifications.map((n) => (n.id === notification.id ? notification : n))
        : [notification, ...state.notifications].slice(0, 50);
      return {
        notifications,
        unreadCount: notifications.filter((n) => !n.is_read).length,
      };
    });
  },

  subscribeToNotifications: (userId: string) => {
    const handle = (payload: any) => {
      const row = payload.new as Notification;
      if (!row || row.user_id !== userId) return;
      get().addNotification(row);
    };

    const channel = supabase
      .channel(`notifications:${userId}:${++subscriptionSeq}`)
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'notifications', filter: `user_id=eq.${userId}` },
        handle
      )
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'notifications', filter: `user_id=eq.${userId}` },
        handle
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  },
}));

