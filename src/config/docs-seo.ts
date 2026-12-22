/**
 * Centralized SEO, Metadata, and Internationalization Policy for chatflow-agent-web.
 *
 * Defines canonical URL generation, robots indexing directives, genuine translation
 * detection, and hreflang alternate mapping across documentation tracks and locales.
 */

import { source } from '@/lib/source';
import {
  DEFAULT_DOC_TRACK,
  DOC_VERSIONS,
  type DocVersionTrack,
  isPublicTrack,
} from './docs-versions';
import type { Metadata } from 'next';

export const SITE_ORIGIN = 'https://chatflowagent.org';

export const SOCIAL_PREVIEW_IMAGE = {
  url: '/brand/social-preview.png',
  width: 1200,
  height: 630,
  alt: 'chatflow-agent — Conversational AI Agents in Python',
} as const;

export const SUPPORTED_LOCALES = ['en', 'es', 'pt-BR'] as const;
export type SupportedLocale = (typeof SUPPORTED_LOCALES)[number];

/** Longest meta description search engines usually show without truncating. */
export const MAX_META_DESCRIPTION_LENGTH = 160;

/**
 * Shorten a meta description to `max` characters at a word boundary, adding an ellipsis.
 * Descriptions within the limit are returned unchanged.
 */
export function clampMetaDescription(text: string, max: number = MAX_META_DESCRIPTION_LENGTH): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max - 1);
  const lastSpace = cut.lastIndexOf(' ');
  const base = (lastSpace > max * 0.6 ? cut.slice(0, lastSpace) : cut).replace(/[\s,;:.\u2014-]+$/, '');
  return `${base}…`;
}

/** Whether a title or description already names the track or its SDK release line. */
function mentionsTrack(text: string, track: DocVersionTrack): boolean {
  const line = track.slice(1); // 'v0.4' -> '0.4'
  return new RegExp(`(^|[^0-9.])v?${line.replace('.', '\\.')}(\\b|\\.)`).test(text);
}

/**
 * Page title for a documentation page. Pages of non-default tracks get the track in the
 * title, so the same topic in several tracks does not produce duplicate titles.
 */
export function buildDocTitle(title: string, track: DocVersionTrack): string {
  if (track === DEFAULT_DOC_TRACK || mentionsTrack(title, track)) return title;
  return `${title} (${track})`;
}

/**
 * Meta description for a documentation page: pages of non-default tracks start with the
 * SDK release they document, and every description is kept within the display limit.
 */
export function buildDocDescription(description: string, track: DocVersionTrack): string {
  const base = description.trim();
  if (track === DEFAULT_DOC_TRACK || mentionsTrack(base, track)) return clampMetaDescription(base);
  return clampMetaDescription(`chatflow-agent ${DOC_VERSIONS[track].sdkVersion}: ${base}`);
}

export interface SocialMetadataOptions {
  title: string;
  description: string;
  url: string;
  locale: string;
  image?: string;
}

/**
 * Creates standardized, localized Open Graph and Twitter Card social metadata.
 */
export function createSocialMetadata({
  title,
  description,
  url,
  locale,
  image = SOCIAL_PREVIEW_IMAGE.url,
}: SocialMetadataOptions): {
  openGraph: NonNullable<Metadata['openGraph']>;
  twitter: NonNullable<Metadata['twitter']>;
} {
  const ogLocale = locale === 'pt-BR' ? 'pt_BR' : locale === 'es' ? 'es_ES' : 'en_US';
  return {
    openGraph: {
      title,
      description,
      url,
      siteName: 'chatflow-agent',
      locale: ogLocale,
      type: 'website',
      images: [
        {
          url: image,
          width: SOCIAL_PREVIEW_IMAGE.width,
          height: SOCIAL_PREVIEW_IMAGE.height,
          alt: SOCIAL_PREVIEW_IMAGE.alt,
        },
      ],
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: [image],
    },
  };
}

export interface DocSeoResolution {
  canonicalPath: string;
  canonicalUrl: string;
  robots: Metadata['robots'];
  languages: Record<string, string>;
  isFallback: boolean;
  isIndexable: boolean;
  track: DocVersionTrack;
  cleanSlug: string[];
}

/**
 * Determine if a specific topic has an authentic, genuine translation in a locale.
 * Strictly prevents English fallback content from masquerading as a translated document.
 */
export function isGenuineTranslation(
  track: DocVersionTrack,
  cleanSlug: string[] = [],
  locale: string,
): boolean {
  if (locale === 'en') {
    return true;
  }
  const targetSlug = [track, ...cleanSlug];
  const page = source.getPage(targetSlug, locale);
  if (!page || !page.path) {
    return false;
  }
  return page.path.startsWith(`${locale}/`);
}

/**
 * Resolve canonical URL, robots directives, and hreflang alternates according to
 * the platform's versioning and internationalization SEO policy.
 */
export function resolveDocSeo({
  track,
  cleanSlug,
  locale,
  isFallback,
}: {
  track: DocVersionTrack;
  cleanSlug: string[];
  locale: string;
  isExplicitTrack: boolean;
  isFallback: boolean;
}): DocSeoResolution {
  // 1. Canonical path & URL:
  // Stable v0.3 canonical URLs use /[locale]/docs/v0.3/...
  // Legacy unversioned URLs canonicalize to their stable v0.3 equivalent.
  // Prerelease v0.4 pages have self-consistent canonical metadata (/[locale]/docs/v0.4/...).
  const subpath = cleanSlug.length > 0 ? `/${cleanSlug.join('/')}` : '';
  const canonicalPath = `/${locale}/docs/${track}${subpath}`;
  const canonicalUrl = `${SITE_ORIGIN}${canonicalPath}`;

  // 2. Robots directives:
  // - English fallback on localized routes: noindex, follow
  // - Latest Stable (v0.4) & Previous Stable (v0.3): index, follow
  const isIndexable = isPublicTrack(track) && !isFallback;
  const robots: Metadata['robots'] = isIndexable
    ? {
        index: true,
        follow: true,
      }
    : {
        index: false,
        follow: true,
      };

  // 3. Hreflang alternates:
  // - Include only genuinely existing translations.
  // - Never advertise English fallback as an actual translation.
  // - Same track and topic across all alternates.
  // - x-default points to the authoritative English route.
  // - Alternates always use canonical versioned paths, never legacy aliases.
  const languages: Record<string, string> = {};

  // English always exists
  languages['en'] = `${SITE_ORIGIN}/en/docs/${track}${subpath}`;
  languages['x-default'] = `${SITE_ORIGIN}/en/docs/${track}${subpath}`;

  // Check genuine Spanish translation
  if (isGenuineTranslation(track, cleanSlug, 'es')) {
    languages['es'] = `${SITE_ORIGIN}/es/docs/${track}${subpath}`;
  }

  // Check genuine Brazilian Portuguese translation
  if (isGenuineTranslation(track, cleanSlug, 'pt-BR')) {
    languages['pt-BR'] = `${SITE_ORIGIN}/pt-BR/docs/${track}${subpath}`;
  }

  return {
    canonicalPath,
    canonicalUrl,
    robots,
    languages,
    isFallback,
    isIndexable,
    track,
    cleanSlug,
  };
}

