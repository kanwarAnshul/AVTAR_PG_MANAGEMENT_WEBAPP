import { useEffect, useState } from 'react';
import { Platform } from 'react-native';
import NetInfo, { NetInfoState } from '@react-native-community/netinfo';

/**
 * Global connectivity hook: true while the device has usable internet.
 *
 * Web/PWA: uses navigator.onLine plus the browser online/offline events
 * (NetInfo's web readings are unreliable and caused false "offline" banners).
 * Native: uses NetInfo (isConnected + isInternetReachable).
 */
export const useIsOnline = (): boolean => {
  const isWeb = Platform.OS === 'web';
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    isWeb ? (typeof navigator !== 'undefined' ? navigator.onLine : true) : true
  );

  useEffect(() => {
    if (isWeb) {
      const update = () =>
        setIsOnline(typeof navigator !== 'undefined' ? navigator.onLine : true);
      update();
      window.addEventListener('online', update);
      window.addEventListener('offline', update);
      return () => {
        window.removeEventListener('online', update);
        window.removeEventListener('offline', update);
      };
    }

    const apply = (state: NetInfoState) => {
      // On simulators isConnected can be true while isInternetReachable is
      // still unknown — treat "connected" as online in that case.
      const reachable =
        state.isInternetReachable === true ||
        (state.isInternetReachable === null && state.isConnected === true);
      setIsOnline(reachable);
    };

    NetInfo.fetch().then(apply).catch(() => {});
    const unsub = NetInfo.addEventListener(apply);
    return unsub;
  }, [isWeb]);

  return isOnline;
};

/** Helper: check if we should show the offline banner */
export const useShouldShowOfflineBanner = (): { show: boolean; isOnline: boolean } => {
  const isOnline = useIsOnline();
  // Initial online state is read synchronously (navigator.onLine on web,
  // optimistic true on native), so the banner never flashes on mount.
  return { show: !isOnline, isOnline };
};

export const isWebOfflineCapable = Platform.OS === 'web';
