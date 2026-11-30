import { useEffect, useRef } from 'react';
import { useTheme } from '@/contexts/ThemeContext';

/** Auth screens are always light; restore the user's theme when leaving them. */
export function useLightThemeOnly() {
  const { theme, setTheme } = useTheme();
  const previousTheme = useRef(theme);

  useEffect(() => {
    previousTheme.current = theme;
    setTheme('light');
    return () => setTheme(previousTheme.current);
    // Only run on mount/unmount — the theme at mount is the one to restore.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
}
