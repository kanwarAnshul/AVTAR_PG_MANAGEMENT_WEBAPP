import { useEffect, useState } from 'react';
import { Dimensions } from 'react-native';

// Breakpoints
const TABLET_MIN = 640;
const DESKTOP_MIN = 1024;

/**
 * Returns responsive grid configuration based on current screen width.
 * Must be called at the top level of a component (as a hook).
 */
export function useResponsiveGrid() {
  const [columns, setColumns] = useState(1);
  const [isDesktop, setIsDesktop] = useState(false);
  const [isTablet, setIsTablet] = useState(false);
  const [cardMargin, setCardMargin] = useState(8);
  const [sectionPadding, setSectionPadding] = useState(24);

  useEffect(() => {
    const updateConfig = () => {
      const w = Dimensions.get('window').width;
      if (w >= DESKTOP_MIN) {
        setColumns(4);
        setIsDesktop(true);
        setIsTablet(false);
        setCardMargin(12);
        setSectionPadding(32);
      } else if (w >= TABLET_MIN) {
        setColumns(2);
        setIsDesktop(false);
        setIsTablet(true);
        setCardMargin(8);
        setSectionPadding(24);
      } else {
        setColumns(1);
        setIsDesktop(false);
        setIsTablet(false);
        setCardMargin(8);
        setSectionPadding(24);
      }
    };

    updateConfig();

    const listener = Dimensions.addEventListener('change', updateConfig);

    return () => listener.remove();
  }, []);

  return { columns, isDesktop, isTablet, cardMargin, sectionPadding };
}