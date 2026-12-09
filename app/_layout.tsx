import React, { useEffect } from 'react';
import { Stack, router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { View, Linking } from 'react-native';
import Text from '../src/components/ui/AppText';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useFonts } from 'expo-font';
import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
  Inter_800ExtraBold,
} from '@expo-google-fonts/inter';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { useAuthStore } from '../src/stores/authStore';
import { useThemeStore } from '../src/stores/themeStore';
import { useLanguageStore } from '../src/stores/languageStore';
import { useNotificationStore } from '../src/stores/notificationStore';
import { OfflineBanner } from '../src/components/OfflineBanner';
import { ErrorBoundary, ErrorBoundaryWrapper } from '../src/components/ErrorBoundary';
import { useServiceWorker } from '../src/hooks/useServiceWorker';
import { usePushNotifications } from '../src/hooks/usePushNotifications';
import { sendDueReminders } from '../src/services/messaging';
import { supabase } from '../src/lib/supabase';
import { installAlertTranslation } from '../src/i18n/patchAlert';

// Translate native Alert dialogs (title, message and buttons) as well.
installAlertTranslation();

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 60 * 5,  // 5 min
      retry: 2,
      refetchOnWindowFocus: true,
      refetchOnReconnect: true,
    },
    mutations: {
      retry: 1,
    },
  },
});

export default function RootLayout() {
  const { initialize, user } = useAuthStore();
  const { loadSavedTheme, isDark, initSystemListener } = useThemeStore();
  const hydrateLanguage = useLanguageStore((s) => s.hydrate);
  const notificationCount = useNotificationStore((s) => s.notifications.length);
  const latestNotificationId = useNotificationStore((s) => s.notifications[0]?.id);
  useServiceWorker();
  usePushNotifications(user?.id);

  const [fontsLoaded, fontError] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
    Inter_800ExtraBold,
  });

  const [timedOut, setTimedOut] = React.useState(false);

  useEffect(() => {
    initSystemListener();
    hydrateLanguage();
    loadSavedTheme();
    initialize();
    // Safety fallback: after 2 seconds, proceed with system fonts if custom fonts lag
    const timer = setTimeout(() => setTimedOut(true), 2000);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    // Reload per-user theme preference whenever the signed-in user changes.
    loadSavedTheme(user?.id);
  }, [user?.id, loadSavedTheme]);

  useEffect(() => {
    // Fire rent-due reminders (5-day lead) once per app foreground session.
    if (user?.id) {
      sendDueReminders().catch(() => {});
    }
  }, [user?.id]);

  useEffect(() => {
    // Auto-sync: when a new notification arrives, refresh live queries so
    // dashboards/lists update without manual navigation.
    if (!latestNotificationId) return;
    queryClient.invalidateQueries();
  }, [latestNotificationId, notificationCount]);

  useEffect(() => {
    // Password-reset deep link (avtarpg://reset-password#access_token=...).
    // The recovery email opens the app; we exchange the tokens for a
    // session and route to the "set a new password" screen.
    const handleUrl = async (url: string) => {
      if (!url || !url.startsWith('avtarpg://reset-password')) return;

      const hashIndex = url.indexOf('#');
      const params = new URLSearchParams(hashIndex >= 0 ? url.slice(hashIndex + 1) : '');
      const accessToken = params.get('access_token');
      const refreshToken = params.get('refresh_token');

      if (!accessToken || !refreshToken) return;

      const { error: sessionError } = await supabase.auth.setSession({
        access_token: accessToken,
        refresh_token: refreshToken,
      });
      if (sessionError) return;

      router.replace('/reset-password');
    };

    // The app may have been launched straight from the link.
    Linking.getInitialURL()
      .then((url) => {
        if (url) handleUrl(url);
      })
      .catch(() => {});

    const subscription = Linking.addEventListener('url', ({ url }) => {
      handleUrl(url);
    });

    return () => subscription.remove();
  }, []);

  // Continue if fonts are loaded, or if font error occurred, or after 2s safety timeout
  if (!fontsLoaded && !fontError && !timedOut) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#4F46E5' }}>
        <Text style={{ color: '#FFF', fontSize: 24, marginBottom: 8 }}>🏠</Text>
        <Text style={{ color: '#FFF', fontSize: 18, fontWeight: 'bold' }}>AVTAR SINGH PG</Text>
        <Text style={{ color: '#E0E7FF', fontSize: 14, marginTop: 4 }}>Loading application...</Text>
      </View>
    );
  }

  // Fallback render if fonts haven't loaded yet
  if (!fontsLoaded && !fontError && !timedOut) {
    return (
      <ErrorBoundaryWrapper fellFrom="RootLayout">
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#4F46E5' }}>
          <Text style={{ color: '#FFF', fontSize: 24, marginBottom: 8 }}>🏠</Text>
          <Text style={{ color: '#FFF', fontSize: 18, fontWeight: 'bold' }}>AVTAR SINGH PG</Text>
          <Text style={{ color: '#E0E7FF', fontSize: 14, marginTop: 4 }}>Loading application...</Text>
        </View>
      </ErrorBoundaryWrapper>
    );
  }

  // Main layout wrapped in ErrorBoundary
  return (
    <ErrorBoundaryWrapper fellFrom="RootLayout">
      <GestureHandlerRootView style={{ flex: 1 }}>
        <SafeAreaProvider>
          <QueryClientProvider client={queryClient}>
            <StatusBar style={isDark ? 'light' : 'dark'} />
            <OfflineBanner />
            <Stack screenOptions={{ headerShown: false, animation: 'slide_from_right' }}>
              <Stack.Screen name="index" />
              <Stack.Screen name="(auth)" />
              <Stack.Screen name="tenant" />
              <Stack.Screen name="warden" />
              <Stack.Screen name="owner" />
              <Stack.Screen name="reset-password" />
            </Stack>
          </QueryClientProvider>
        </SafeAreaProvider>
      </GestureHandlerRootView>
    </ErrorBoundaryWrapper>
  );
}
