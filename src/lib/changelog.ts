import { changelog } from '@/.source';
import { DEFAULT_LOCALE } from '@/config/languages';

export type ChangelogEntry = (typeof changelog)[number];

export interface ResolvedChangelog {
  entry: ChangelogEntry;
  /** True when the requested locale has no translation and English is shown. */
  isFallback: boolean;
}

function findEntry(locale: string): ChangelogEntry | undefined {
  return changelog.find((item) => item.info.path === `${locale}/index.mdx`);
}

/** Whether a genuine (non-fallback) changelog translation exists for the locale. */
export function hasChangelogTranslation(locale: string): boolean {
  return findEntry(locale) !== undefined;
}

/**
 * Resolve the changelog for a locale, falling back to the authoritative
 * English version when the translation does not exist.
 */
export function resolveChangelog(locale: string): ResolvedChangelog | null {
  const localized = findEntry(locale);
  if (localized) {
    return { entry: localized, isFallback: false };
  }
  const english = findEntry(DEFAULT_LOCALE);
  return english ? { entry: english, isFallback: locale !== DEFAULT_LOCALE } : null;
}
