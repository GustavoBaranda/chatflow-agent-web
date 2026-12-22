'use client';

import { useSyncExternalStore } from 'react';
import { flushSync } from 'react-dom';
import { useTheme } from 'next-themes';
import { useTranslations } from 'next-intl';
import { MoonIcon, SunIcon } from './ThemeIcons';

const emptySubscribe = () => () => {};
const motionQuery = '(prefers-reduced-motion: reduce)';

function subscribeMotion(notify: () => void) {
  const query = window.matchMedia(motionQuery);
  query.addEventListener('change', notify);
  return () => query.removeEventListener('change', notify);
}

const getReducedMotion = () => window.matchMedia(motionQuery).matches;

export function ThemeToggle() {
  const t = useTranslations('theme');
  const { resolvedTheme, setTheme } = useTheme();
  const mounted = useSyncExternalStore(emptySubscribe, () => true, () => false);
  const reducedMotion = useSyncExternalStore(subscribeMotion, getReducedMotion, () => false);

  if (!mounted) {
    return (
      <button
        type="button"
        className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-border bg-card text-muted-foreground transition-colors"
        aria-label={t('toggle')}
      >
        <SunIcon className="h-4 w-4" aria-hidden="true" reducedMotion={reducedMotion} />
      </button>
    );
  }

  const isDark = resolvedTheme === 'dark';

  const handleToggle = () => {
    const next = isDark ? 'light' : 'dark';
    const reduceMotion = typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (!reduceMotion && typeof document !== 'undefined' && typeof document.startViewTransition === 'function') {
      try {
        document.startViewTransition(() => {
          flushSync(() => {
            setTheme(next);
          });
        });
        return;
      } catch {
        // Fall back to direct setTheme if startViewTransition throws or is aborted
      }
    }

    setTheme(next);
  };

  return (
    <button
      type="button"
      onClick={handleToggle}
      className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-border bg-card text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-primary cursor-pointer"
      aria-label={isDark ? t('light') : t('dark')}
      aria-pressed={isDark}
    >
      {isDark ? (
        <MoonIcon className="h-4 w-4" aria-hidden="true" reducedMotion={reducedMotion} />
      ) : (
        <SunIcon className="h-4 w-4" aria-hidden="true" reducedMotion={reducedMotion} />
      )}
    </button>
  );
}
