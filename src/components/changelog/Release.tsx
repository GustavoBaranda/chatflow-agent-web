import type { ReactNode } from 'react';
import { BookOpen, ExternalLink } from 'lucide-react';
import { Link } from '@/i18n/navigation';
import { GitHubIcon } from '@/components/ui/icons';
import { buildChangelogRelease, formatReleaseDate } from '@/lib/changelog-release';

export interface ReleaseLabels {
  /** Link text to the documentation track, e.g. "Documented in v0.4". */
  documentedIn: (track: string) => string;
  /** Link text to the GitHub release page. */
  githubRelease: string;
  /** Accessible label for the install command. */
  installCommand: string;
}

export interface ReleaseProps {
  version: string;
  date: string;
  locale: string;
  labels: ReleaseLabels;
  children?: ReactNode;
}

/**
 * One stable release in the changelog. Rendered from MDX as
 * <Release version="0.4.1" date="2026-12-07">…</Release>; locale and labels
 * are bound by the page.
 */
export function Release({ version, date, locale, labels, children }: ReleaseProps) {
  const release = buildChangelogRelease(version, date);
  const headingId = release.anchorId;

  return (
    <section
      aria-labelledby={headingId}
      data-release={release.version}
      className="mt-8 scroll-mt-24 rounded-xl border border-border bg-card p-5 shadow-xs sm:p-6"
    >
      <header className="not-prose flex flex-wrap items-center gap-x-4 gap-y-2">
        <h3 id={headingId} className="scroll-mt-24 text-xl font-bold text-foreground">
          <a href={`#${headingId}`} className="hover:underline focus-visible:outline-2 focus-visible:outline-primary">
            {release.version}
          </a>
        </h3>
        <time dateTime={release.date} className="text-sm text-muted-foreground">
          {formatReleaseDate(release.date, locale)}
        </time>
        {release.isDocumentedVersion && release.track ? (
          <Link
            href={`/docs/${release.track}`}
            className="inline-flex items-center gap-1.5 rounded-full border border-primary/20 bg-primary/10 px-2.5 py-0.5 text-xs font-semibold text-primary hover:underline focus-visible:outline-2 focus-visible:outline-primary"
          >
            <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{labels.documentedIn(release.track)}</span>
          </Link>
        ) : null}
      </header>

      <div className="release-body">{children}</div>

      <footer className="not-prose mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4 text-sm">
        <code
          aria-label={labels.installCommand}
          className="max-w-full overflow-x-auto whitespace-nowrap rounded-md bg-muted px-2 py-1 font-mono text-xs text-foreground"
        >
          {release.installCommand}
        </code>
        <a
          href={release.githubReleaseUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 font-medium text-primary hover:underline focus-visible:outline-2 focus-visible:outline-primary"
        >
          <GitHubIcon className="h-4 w-4" />
          <span>{labels.githubRelease}</span>
          <ExternalLink className="h-3.5 w-3.5 opacity-70" aria-hidden="true" />
        </a>
      </footer>
    </section>
  );
}
