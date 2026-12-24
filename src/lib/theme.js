const KEY = 'theme';

function stored() {
  try {
    const theme = localStorage.getItem(KEY);
    return theme === 'light' || theme === 'dark' ? theme : null;
  } catch {
    return null; // storage unavailable
  }
}

/** Current theme as resolved by the inline head script ('light' | 'dark'). */
export function currentTheme() {
  return document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light';
}

/** Apply a theme to the document and persist the choice. */
export function applyTheme(theme) {
  document.documentElement.dataset.theme = theme;
  try {
    localStorage.setItem(KEY, theme);
  } catch {
    // ignore unavailable storage
  }
}

/**
 * Follow the OS setting for as long as the user has not picked a theme here.
 * Returns the unsubscribe function, so it can be used directly as an effect.
 */
export function followSystemTheme(onChange) {
  const systemDark = matchMedia('(prefers-color-scheme: dark)');
  const listener = (event) => {
    if (stored()) return;
    const theme = event.matches ? 'dark' : 'light';
    document.documentElement.dataset.theme = theme;
    onChange(theme);
  };
  systemDark.addEventListener('change', listener);
  return () => systemDark.removeEventListener('change', listener);
}
