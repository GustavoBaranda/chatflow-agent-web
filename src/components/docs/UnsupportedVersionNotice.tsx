import Link from 'next/link';
import { useLocale, useTranslations } from 'next-intl';
import { TriangleAlert } from 'lucide-react';
import {
  DEFAULT_DOC_TRACK,
  DOC_VERSIONS,
  buildVersionedDocPath,
  resolveVersionSwitchUrl,
  type DocVersionTrack,
} from '@/config/docs-versions';

export interface UnsupportedVersionNoticeProps {
  track: DocVersionTrack;
  cleanSlug: string[];
}

/** Tells readers of an unsupported track where the current version of the page is. */
export function UnsupportedVersionNotice({ track, cleanSlug }: UnsupportedVersionNoticeProps) {
  const t = useTranslations('unsupportedNotice');
  const locale = useLocale();
  const currentUrl = resolveVersionSwitchUrl({
    currentPathname: buildVersionedDocPath(track, cleanSlug, locale),
    targetTrack: DEFAULT_DOC_TRACK,
    locale,
  });

  return (
    <aside
      aria-label={t('label')}
      data-testid="unsupported-version-notice"
      className="flex items-start gap-2.5 rounded-lg border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm text-foreground"
    >
      <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden="true" />
      <p>
        {t('message', { version: DOC_VERSIONS[track].sdkVersion })}{' '}
        <Link href={currentUrl} className="font-medium text-primary underline underline-offset-2">
          {t('link', { version: DOC_VERSIONS[DEFAULT_DOC_TRACK].sdkVersion })}
        </Link>
      </p>
    </aside>
  );
}
