export type ThemePreference = 'system' | 'light' | 'dark';

export const FCN_THEME_STORAGE_KEY = 'fcn_theme';

export function getStoredThemePreference(): ThemePreference {
  if (typeof window === 'undefined') return 'system';
  try {
    const raw = window.localStorage.getItem(FCN_THEME_STORAGE_KEY);
    if (raw === 'light' || raw === 'dark' || raw === 'system') return raw;
  } catch {
    // ignore storage restrictions
  }
  return 'system';
}

export function resolveIsDark(pref: ThemePreference): boolean {
  if (pref === 'dark') return true;
  if (pref === 'light') return false;
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-color-scheme: dark)').matches;
}

export function applyThemePreference(pref: ThemePreference): boolean {
  const isDark = resolveIsDark(pref);
  if (typeof document !== 'undefined') {
    const root = document.documentElement;
    root.classList.toggle('dark', isDark);
    root.style.colorScheme = isDark ? 'dark' : 'light';
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      meta.setAttribute('content', isDark ? '#08130d' : '#064b2e');
    }
  }
  return isDark;
}

export function setThemePreference(pref: ThemePreference): boolean {
  if (typeof window !== 'undefined') {
    try {
      if (pref === 'system') {
        window.localStorage.removeItem(FCN_THEME_STORAGE_KEY);
      } else {
        window.localStorage.setItem(FCN_THEME_STORAGE_KEY, pref);
      }
    } catch {
      // ignore storage errors
    }
    window.dispatchEvent(new CustomEvent('fcn-theme-change', { detail: { pref } }));
  }
  return applyThemePreference(pref);
}
