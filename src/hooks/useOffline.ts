import { useEffect, useState } from 'react';
import { Platform } from 'react-native';

// Fallback for when netinfo is not available or gives unreliable results
// On web, we use the navigator.onLine property which is more reliable
const useIsOnlineWeb = (): boolean => {
  // navigator.onLine is reliable for web/PWA
  // It becomes false when user goes offline (disconnects, closes network, etc.)
  // It becomes true when back online
  return navigator.onLine;
};

/** Global connectivity hook: resolves true when the device has usable internet. */
export const useIsOnline = (): boolean => {
  // On web, use navigator.onLine which is reliable
  // On native, use NetInfo
  if (Platform.OS === 'web') {
    return useIsOnlineWeb();
  }

  const [isOnline, setIsOnline] = useState<boolean>(true);

  useEffect(() => {
    // Initial fetch
    const fetchInitial = async () => {
      try {
        const state = await NetInfo.fetch();
        const reachable =
          state.isInternetReachable === true ||
          (state.isInternetReachable === null && state.isConnected === true);
        setIsOnline(reachable);
      } catch (e) {
        // If fetch fails, fall back to navigator.onLine for web-like behavior
        setIsOnline(navigator.onLine);
      }
    };

    fetchInitial();

    // Listen for changes
    const unsub = NetInfo.addEventListener(state => {
      const reachable =
        state.isInternetReachable === true ||
        (state.isInternetReachable === null && state.isConnected === true);
      setIsOnline(reachable);
    });

    return () => {
      unsub();
      // Also listen to browser online/offline events as backup on native
      if (Platform.OS !== 'web') {
        const onlineHandler = () => setIsOnline(true);
        const offlineHandler = () => setIsOnline(false);
        window.addEventListener('online', onlineHandler);
        window.addEventListener('offline', offlineHandler);
        return () => {
          window.removeEventListener('online', onlineHandler);
          window.removeEventListener('offline', offlineHandler);
        };
      }
    };
  }, []);

  return isOnline;
};

/** Helper: check if we should show the offline banner */
export const useShouldShowOfflineBanner = (): { show: boolean; isOnline: boolean } => {
  const isOnline = useIsOnline();

  // Only show banner if we've had a moment to determine connectivity
  // Don't show on initial mount - give it a second
  const [initialized, setInitialized] = useState(false);

  useEffect(() => {
    setInitialized(true);
  }, [isOnline]);

  return {
    show: initialized ? !isOnline : false,
    isOnline,
  };
};