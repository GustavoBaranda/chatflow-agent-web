/**
 * Centralized Documentation Version Registry for chatflow-agent-web.
 *
 * Defines the documentation tracks, published SDK version associations,
 * release statuses, route prefixes, and resolution utilities.
 */

export type DocVersionTrack = 'v0.5' | 'v0.4' | 'v0.3';

export type DocReleaseStatus = 'stable' | 'beta' | 'prerelease' | 'legacy';

export interface DocVersionConfig {
  /** Identifier used in URLs and file trees (e.g., 'v0.4') */
  track: DocVersionTrack;
  /** Exact published release of chatflow-agent on PyPI */
  sdkVersion: string;
  /** Release classification: 'stable' for latest production, 'beta' for a release the SDK labels Beta, 'legacy' for previous stable */
  status: DocReleaseStatus;
  /** Human-readable display label */
  label: string;
  /** Compact badge label (e.g., 'Latest / Beta', 'Previous Stable') */
  badgeLabel: string;
  /** Whether this track is the default track (served by unversioned /docs routes) */
  isDefault: boolean;
  /**
   * Whether the track is published on the site. A non-public track keeps its content in
   * the repository (and in parity and translation checks) but has no routes, no selector
   * entry, no sitemap entries, no search results and no changelog links.
   */
  isPublic: boolean;
  /** Route prefix under /[locale]/docs/ (e.g., 'v0.4') */
  routePrefix: string;
  /** Installation command for this track */
  installCommand: string;
  /** Supported launch locales */
  supportedLocales: readonly ['en', 'es', 'pt-BR'];
  /** Short description of the track */
  description: string;
}

/** Track served by unversioned /docs routes and preselected in the version selector. */
export const DEFAULT_DOC_TRACK: DocVersionTrack = 'v0.5';

/**
 * Documentation entry link for navigation. It names the default track because
 * `/docs` redirects, and prefetching a redirected route can repeat forever.
 */
export const DEFAULT_DOCS_HREF = `/docs/${DEFAULT_DOC_TRACK}`;
/** Previous release line, kept selectable after the default track moved on. */
export const PREVIOUS_STABLE_TRACK: DocVersionTrack = 'v0.4';

export const DOC_VERSIONS: Record<DocVersionTrack, DocVersionConfig> = {
  'v0.5': {
    track: 'v0.5',
    sdkVersion: '0.5.2',
    status: 'beta',
    label: 'v0.5.2 — Latest / Beta',
    badgeLabel: 'Latest / Beta',
    isDefault: true,
    isPublic: true,
    routePrefix: 'v0.5',
    installCommand: 'pip install chatflow-agent==0.5.2',
    supportedLocales: ['en', 'es', 'pt-BR'] as const,
    description: 'Latest release, labeled Beta by the SDK, targeting published SDK v0.5.2.',
  },
  'v0.4': {
    track: 'v0.4',
    sdkVersion: '0.4.1',
    status: 'stable',
    label: 'v0.4.1 — Previous Stable',
    badgeLabel: 'Previous Stable',
    isDefault: false,
    isPublic: true,
    routePrefix: 'v0.4',
    installCommand: 'pip install chatflow-agent==0.4.1',
    supportedLocales: ['en', 'es', 'pt-BR'] as const,
    description: 'Last release labeled Production/Stable by the SDK, targeting published SDK v0.4.1.',
  },
  'v0.3': {
    track: 'v0.3',
    sdkVersion: '0.3.4',
    status: 'legacy',
    label: 'v0.3.4 — Legacy',
    badgeLabel: 'Legacy',
    isDefault: false,
    isPublic: true,
    routePrefix: 'v0.3',
    installCommand: 'pip install chatflow-agent==0.3.4',
    supportedLocales: ['en', 'es', 'pt-BR'] as const,
    description: 'Previous stable release targeting published SDK v0.3.4 and compatible patches 0.3.0–0.3.4.',
  },
} as const;

export const ALL_DOC_TRACKS: readonly DocVersionTrack[] = ['v0.5', 'v0.4', 'v0.3'] as const;

/** Tracks published on the site, newest first. */
export const PUBLIC_DOC_TRACKS: readonly DocVersionTrack[] = ALL_DOC_TRACKS.filter(
  (track) => DOC_VERSIONS[track].isPublic,
);

/** Whether a track is published on the site. */
export function isPublicTrack(track: DocVersionTrack): boolean {
  return DOC_VERSIONS[track].isPublic;
}

/**
 * Detect the public track a pathname belongs to (`/en/docs/v0.3/...` -> 'v0.3').
 * Paths outside a public track resolve to the default track.
 */
export function detectTrackFromPathname(pathname: string): DocVersionTrack {
  return PUBLIC_DOC_TRACKS.find((track) => new RegExp(`/docs/${track.replace('.', '\\.')}(?:/|$)`).test(pathname)) ?? DEFAULT_DOC_TRACK;
}

import { TRACK_AVAILABLE_TOPICS } from './docs-topics-manifest';
export { TRACK_AVAILABLE_TOPICS };

/**
 * Type guard to check if a string is a valid documentation track identifier.
 */
export function isValidVersionTrack(track: unknown): track is DocVersionTrack {
  return typeof track === 'string' && Object.prototype.hasOwnProperty.call(DOC_VERSIONS, track);
}

/**
 * Retrieve configuration for a specific documentation track.
 */
export function getVersionConfig(track: DocVersionTrack): DocVersionConfig {
  return DOC_VERSIONS[track];
}

/**
 * Retrieve configuration for the default documentation track.
 */
export function getDefaultVersionConfig(): DocVersionConfig {
  return DOC_VERSIONS[DEFAULT_DOC_TRACK];
}

/**
 * Parse an incoming slug array to detect explicit version track or unversioned fallback.
 *
 * Example:
 *   ['v0.3', 'guides', 'agents'] -> { track: 'v0.3', cleanSlug: ['guides', 'agents'], isExplicitTrack: true }
 *   ['guides', 'agents']         -> { track: 'v0.3', cleanSlug: ['guides', 'agents'], isExplicitTrack: false }
 *   []                           -> { track: 'v0.3', cleanSlug: [], isExplicitTrack: false }
 */
export function resolveVersionAndSlug(slug: string[] = []): {
  track: DocVersionTrack;
  cleanSlug: string[];
  isExplicitTrack: boolean;
} {
  if (slug.length > 0 && isValidVersionTrack(slug[0])) {
    return {
      track: slug[0],
      cleanSlug: slug.slice(1),
      isExplicitTrack: true,
    };
  }

  return {
    track: DEFAULT_DOC_TRACK,
    cleanSlug: [...slug],
    isExplicitTrack: false,
  };
}

/**
 * Construct a versioned canonical URL path for a document.
 *
 * Example:
 *   buildVersionedDocPath('v0.3', ['guides', 'agents'], 'es') -> '/es/docs/v0.3/guides/agents'
 *   buildVersionedDocPath('v0.3', [], 'en')                   -> '/en/docs/v0.3'
 */
export function buildVersionedDocPath(
  track: DocVersionTrack,
  slug: string[] = [],
  locale: string = 'en',
): string {
  const parts = [locale, 'docs', track, ...slug].filter(Boolean);
  return `/${parts.join('/')}`;
}

/**
 * Construct an unversioned (legacy/alias) URL path for a document.
 *
 * Example:
 *   buildUnversionedDocPath(['guides', 'agents'], 'en') -> '/en/docs/guides/agents'
 */
export function buildUnversionedDocPath(slug: string[] = [], locale: string = 'en'): string {
  const parts = [locale, 'docs', ...slug].filter(Boolean);
  return `/${parts.join('/')}`;
}

/**
 * Check if a documentation topic (represented by its clean slug segments) exists in a track.
 */
export function isTopicAvailableInTrack(track: DocVersionTrack, cleanSlug: string[] = []): boolean {
  if (cleanSlug.length === 0) return true;
  const subpath = cleanSlug.join('/');
  const topics = TRACK_AVAILABLE_TOPICS[track];
  return topics ? topics.includes(subpath) : false;
}

/**
 * Determine the destination URL when switching documentation versions.
 *
 * Preserves the current locale, and preserves the current topic if it exists in the
 * destination track. If the topic does not exist, falls back to the destination track overview.
 * Never duplicates version prefixes.
 *
 * Examples:
 *   /es/docs/v0.3/guides/agents (to v0.4)             -> /es/docs/v0.4/guides/agents
 *   /en/docs/v0.4/guides/runner-lifecycle (to v0.3)   -> /en/docs/v0.3/guides/runner-lifecycle
 *   /pt-BR/docs/guides/agents (to v0.4)               -> /pt-BR/docs/v0.4/guides/agents
 *   /en/docs/v0.4/unknown-topic (to v0.3)             -> /en/docs/v0.3
 *   /es/docs (to v0.4)                                -> /es/docs/v0.4
 */
export function resolveVersionSwitchUrl({
  currentPathname,
  targetTrack,
  locale,
}: {
  currentPathname: string;
  targetTrack: DocVersionTrack;
  locale?: string;
}): string {
  const cleanPath = currentPathname.split('?')[0].split('#')[0];
  const segments = cleanPath.split('/').filter(Boolean);

  let detectedLocale = locale || 'en';
  let docsIndex = -1;

  for (let i = 0; i < segments.length; i++) {
    if (['en', 'es', 'pt-BR'].includes(segments[i])) {
      detectedLocale = segments[i];
    }
    if (segments[i] === 'docs') {
      docsIndex = i;
      break;
    }
  }

  // If not currently on a /docs route, navigate to target track overview
  if (docsIndex === -1) {
    return `/${detectedLocale}/docs/${targetTrack}`;
  }

  const afterDocs = segments.slice(docsIndex + 1);

  // Strip any existing version prefix so we never duplicate it
  let cleanSlug: string[] = [];
  if (afterDocs.length > 0 && isValidVersionTrack(afterDocs[0])) {
    cleanSlug = afterDocs.slice(1);
  } else {
    cleanSlug = afterDocs;
  }

  // If at root of docs, go to target track overview
  if (cleanSlug.length === 0) {
    return `/${detectedLocale}/docs/${targetTrack}`;
  }

  // Check if topic exists in target track
  if (isTopicAvailableInTrack(targetTrack, cleanSlug)) {
    return `/${detectedLocale}/docs/${targetTrack}/${cleanSlug.join('/')}`;
  }

  // Missing topic fallback: destination track overview
  return `/${detectedLocale}/docs/${targetTrack}`;
}


