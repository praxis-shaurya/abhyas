// Light / dark / follow-the-phone. Stored in localStorage (not IndexedDB)
// because index.html reads it synchronously before the first paint; an
// async read would flash the wrong theme for a moment on every launch.

export type ThemeChoice = 'system' | 'light' | 'dark';

export const THEME_KEY = 'abhyas-theme';

const BAR_COLOR = { light: '#ffffff', dark: '#0a0a0a' } as const;

export function getTheme(): ThemeChoice {
  try {
    const saved = localStorage.getItem(THEME_KEY);
    return saved === 'light' || saved === 'dark' ? saved : 'system';
  } catch {
    return 'system'; // localStorage can throw in some private modes
  }
}

export function setTheme(choice: ThemeChoice): void {
  try {
    if (choice === 'system') localStorage.removeItem(THEME_KEY);
    else localStorage.setItem(THEME_KEY, choice);
  } catch {
    // Not saved, but still applied for this visit.
  }
  applyTheme(choice);
}

/** Sets data-theme on <html> (the CSS keys off it) and the phone's top-bar colour. */
export function applyTheme(choice: ThemeChoice): void {
  const root = document.documentElement;
  if (choice === 'system') delete root.dataset.theme;
  else root.dataset.theme = choice;

  // index.html has one theme-color per colour scheme. With a fixed choice,
  // both get that colour; with "system", each goes back to its own.
  document.querySelectorAll('meta[name="theme-color"]').forEach((meta) => {
    const own = meta.getAttribute('media')?.includes('dark') ? 'dark' : 'light';
    meta.setAttribute('content', BAR_COLOR[choice === 'system' ? own : choice]);
  });
}
