'use client';

import { useEffect, useState } from 'react';
import { Moon, Sun } from 'lucide-react';
import {
  applyThemePreference,
  getStoredThemePreference,
  setThemePreference,
} from '@/lib/theme';

export default function ThemeToggle({ className = '' }: { className?: string }) {
  const [isDark, setIsDark] = useState(false);

  useEffect(() => {
    const sync = () => {
      const pref = getStoredThemePreference();
      setIsDark(applyThemePreference(pref));
    };

    sync();

    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onSystemChange = () => {
      if (getStoredThemePreference() === 'system') {
        sync();
      }
    };
    const onCustomChange = () => sync();

    mq.addEventListener('change', onSystemChange);
    window.addEventListener('fcn-theme-change', onCustomChange);
    window.addEventListener('storage', sync);

    return () => {
      mq.removeEventListener('change', onSystemChange);
      window.removeEventListener('fcn-theme-change', onCustomChange);
      window.removeEventListener('storage', sync);
    };
  }, []);

  function toggle() {
    const nextPref = isDark ? 'light' : 'dark';
    setIsDark(setThemePreference(nextPref));
  }

  return (
    <button
      type="button"
      onClick={toggle}
      className={`fcn-theme-toggle ${className}`.trim()}
      aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
      title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
    >
      {isDark ? <Sun size={18} /> : <Moon size={18} />}
    </button>
  );
}
