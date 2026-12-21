/**
 * Pure helpers for changelog release entries.
 *
 * Everything a release entry links to (install command, GitHub release,
 * documentation track) is derived from its version and the documentation
 * version registry, so entries never hardcode routes.
 */
import {
  DOC_VERSIONS,
  PUBLIC_DOC_TRACKS,
  type DocVersionTrack,
} from '@/config/docs-versions';

export const SDK_RELEASES_BASE_URL = 'https://github.com/GustavoBaranda/chatflow-agent/releases/tag';

/** Only final releases (MAJOR.MINOR.PATCH) may appear in the public changelog. */
const STABLE_VERSION_RE = /^(\d+)\.(\d+)\.(\d+)$/;
const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export interface ChangelogRelease {
  version: string;
  /** Publication date as YYYY-MM-DD (UTC). */
  date: string;
  /** Fragment identifier for deep links, e.g. 'v0.4.1'. */
  anchorId: string;
  installCommand: string;
  githubReleaseUrl: string;
  /** Documentation track for this release line, when the site has one. */
  track: DocVersionTrack | null;
  /** True when this exact version is the one the track documents. */
  isDocumentedVersion: boolean;
}

export function isStableVersion(version: string): boolean {
  return STABLE_VERSION_RE.test(version);
}

/**
 * Resolve the published documentation track for a release line ('0.4.1' -> 'v0.4').
 * Returns null when the site publishes no documentation for that line.
 */
export function resolveReleaseTrack(version: string): DocVersionTrack | null {
  const match = STABLE_VERSION_RE.exec(version);
  if (!match) return null;
  const candidate = `v${match[1]}.${match[2]}`;
  return (PUBLIC_DOC_TRACKS as readonly string[]).includes(candidate)
    ? (candidate as DocVersionTrack)
    : null;
}

/**
 * Build the derived data for one release entry.
 * Throws on prerelease versions or malformed dates so mistakes fail the build.
 */
export function buildChangelogRelease(version: string, date: string): ChangelogRelease {
  if (!isStableVersion(version)) {
    throw new Error(`Changelog entries must be stable MAJOR.MINOR.PATCH releases, got "${version}".`);
  }
  if (!ISO_DATE_RE.test(date) || Number.isNaN(Date.parse(`${date}T00:00:00Z`))) {
    throw new Error(`Changelog entry ${version} must use a YYYY-MM-DD date, got "${date}".`);
  }

  const track = resolveReleaseTrack(version);

  return {
    version,
    date,
    anchorId: `v${version}`,
    installCommand: `pip install chatflow-agent==${version}`,
    githubReleaseUrl: `${SDK_RELEASES_BASE_URL}/v${version}`,
    track,
    isDocumentedVersion: track !== null && DOC_VERSIONS[track].sdkVersion === version,
  };
}

/** Format a YYYY-MM-DD release date for display in the given locale (UTC, no time shift). */
export function formatReleaseDate(date: string, locale: string): string {
  return new Intl.DateTimeFormat(locale, { dateStyle: 'long', timeZone: 'UTC' }).format(
    new Date(`${date}T00:00:00Z`),
  );
}
