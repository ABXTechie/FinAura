import { useEffect, useState } from 'react';

const KEY = 'finaura-theme';
export function applyTheme(pref) {
  const resolved = pref === 'system' ? (window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark') : pref;
  document.documentElement.dataset.theme = resolved;
}

export function useTheme() {
  const [theme, setThemeState] = useState(() => localStorage.getItem(KEY) || 'dark');
  useEffect(() => {
    applyTheme(theme);
    localStorage.setItem(KEY, theme);
  }, [theme]);
  return [theme, setThemeState];
}

applyTheme(typeof localStorage !== 'undefined' ? localStorage.getItem(KEY) || 'dark' : 'dark');
