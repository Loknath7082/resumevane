'use client';

import { useState, useCallback, useEffect } from 'react';

/**
 * Light/Dark theme toggle.
 * Toggles the `html.dark` class and persists the choice to localStorage.
 * The initial class is applied by the no-FOUC ThemeScript before paint;
 * this component only drives user-initiated toggles after hydration.
 *
 * Hydration safety: `isDark` and `mounted` both start as `false`, so the
 * rendered HTML is identical on SSR and initial client hydration. The
 * `html.dark` class is read only inside `useEffect()` after mount, which
 * eliminates React #425 / #423 hydration errors.
 */
export function ThemeToggle() {
  const [isDark, setIsDark] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    // Read the server-applied html.dark class only after mount so SSR and
    // initial client HTML stay identical (zero React #425/#423 hydration errors).
    if (document.documentElement.classList.contains('dark')) {
      setIsDark(true);
    }
  }, []);

  const toggle = useCallback(() => {
    const root = document.documentElement;
    const next = !isDark;
    // Swap text and surfaces in the same frame to preserve contrast.
    root.classList.add('switching-theme');
    root.classList.toggle('dark', next);
    requestAnimationFrame(() => requestAnimationFrame(() => root.classList.remove('switching-theme')));
    localStorage.setItem('theme', next ? 'dark' : 'light');
    setIsDark(next);
  }, [isDark]);

  return (
    <button
      type="button"
      onClick={toggle}
      className="btn-ghost"
      aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
      title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
    >
      {isDark ? (
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364 6.364l-.707.707M6.343 6.343l-.707-.707m12.728 0l-.707.707M6.343 17.657l-.707-.707M16 12a4 4 0 11-8 0 4 4 0 018 0z" />
        </svg>
      ) : (
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z" />
        </svg>
      )}
      <span className="sr-only">{isDark ? 'Dark mode' : 'Light mode'}</span>
    </button>
  );
}
