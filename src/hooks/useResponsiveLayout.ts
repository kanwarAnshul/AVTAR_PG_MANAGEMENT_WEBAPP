import { useEffect, useState } from 'react';
import { Dimensions, Platform } from 'react-native';

const { width: initialWidth, height: initialHeight } = Dimensions.get('window');

// Breakpoints
const MOBILE_MAX = 640;    // up to 480px phone
const TABLET_MIN = 640;    // 640px-1024px tablet
const DESKTOP_MIN = 1024;  // 1024px+ desktop

export type ScreenSize = 'mobile' | 'tablet' | 'desktop' | 'large-desktop';

export function useScreenSize() {
  const [size, setSize] = useState<ScreenSize>('mobile');

  useEffect(() => {
    // Initial assessment
    const updateSize = () => {
      const w = Dimensions.get('window').width;
      if (w >= DESKTOP_MIN) setSize('large-desktop');
      else if (w >= TABLET_MIN) setSize('tablet');
      else if (w >= MOBILE_MAX) setSize('mobile');
      else setSize('mobile');
    };

    updateSize();

    // Listen for changes
    const listener = Dimensions.addEventListener('change', updateSize);

    return () => listener.remove();
  }, []);

  return size;
}

export function isDesktop() {
  return initialWidth >= DESKTOP_MIN;
}

export function isLargeDesktop() {
  return initialWidth >= 1440;
}

export function isTablet() {
  return initialWidth >= TABLET_MIN && initialWidth < DESKTOP_MIN;
}

export function isMobile() {
  return initialWidth < TABLET_MIN;
}