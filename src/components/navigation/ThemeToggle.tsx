'use client';

import { useSyncExternalStore, type MouseEvent } from 'react';
import { flushSync } from 'react-dom';
import { useTheme } from 'next-themes';
import { useTranslations } from 'next-intl';
import { MoonIcon, SunIcon } from './ThemeIcons';

const emptySubscribe = () => () => {};
const motionQuery = '(prefers-reduced-motion: reduce)';
const THEME_REVEAL_MS = 500;
const THEME_COLOR_TRANSITION_MS = 400;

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

  const handleToggle = (event: MouseEvent<HTMLButtonElement>) => {
    const next = isDark ? 'light' : 'dark';

    if (reducedMotion) {
      setTheme(next);
      return;
    }

    // Reveal the new theme with a circle that grows from the toggle until it covers the page.
    const rect = event.currentTarget.getBoundingClientRect();
    const x = rect.left + rect.width / 2;
    const y = rect.top + rect.height / 2;
    const radius = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y));

    if (typeof document.startViewTransition === 'function') {
      try {
        const transition = document.startViewTransition(() => {
          flushSync(() => {
            setTheme(next);
          });
        });
        transition.ready
          .then(() => {
            document.documentElement.animate(
              { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`] },
              { duration: THEME_REVEAL_MS, easing: 'cubic-bezier(0.4, 0, 0.2, 1)', pseudoElement: '::view-transition-new(root)' },
            );
          })
          .catch(() => {
            // The theme is already applied; only the reveal animation was skipped.
          });
        return;
      } catch {
        // Fall back to the color transition below if startViewTransition throws.
      }
    }

    // Browsers without View Transitions: transition colors briefly instead of switching abruptly.
    const root = document.documentElement;
    root.classList.add('theme-switching');
    setTheme(next);
    window.setTimeout(() => root.classList.remove('theme-switching'), THEME_COLOR_TRANSITION_MS);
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
