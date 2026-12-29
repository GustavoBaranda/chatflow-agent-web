import { notFound } from 'next/navigation';
import { setRequestLocale } from 'next-intl/server';
import { DocsPage, DocsBody, DocsTitle, DocsDescription } from 'fumadocs-ui/page';
import defaultMdxComponents from 'fumadocs-ui/mdx';
import { Callout } from 'fumadocs-ui/components/callout';
import { Tab, Tabs } from 'fumadocs-ui/components/tabs';
import { Step, Steps } from 'fumadocs-ui/components/steps';
import { Card, Cards } from 'fumadocs-ui/components/card';
import { source, resolveDocPage } from '@/lib/source';
import { TranslationNotice } from '@/components/docs/TranslationNotice';
import { OutdatedNotice } from '@/components/docs/OutdatedNotice';
import { UnsupportedVersionNotice } from '@/components/docs/UnsupportedVersionNotice';
import { VersionBadge } from '@/components/docs/VersionBadge';
import { DEFAULT_DOC_TRACK, DOC_VERSIONS, isPublicTrack, isValidVersionTrack } from '@/config/docs-versions';
import { buildDocDescription, buildDocTitle, createSocialMetadata, resolveDocSeo } from '@/config/docs-seo';
import { JsonLd } from '@/components/seo/JsonLd';
import { getDocStructuredData } from '@/lib/structured-data';
import { getAuthoritativeSourceHash, isTranslationOutdated } from '@/lib/translation-freshness';
import { DEFAULT_LOCALE } from '@/config/languages';
import type { Metadata } from 'next';

const customMdxComponents = {
  ...defaultMdxComponents,
  Card,
  Cards,
  Callout,
  Tab,
  Tabs,
  Step,
  Steps,
  VersionBadge,
};

interface PageProps {
  params: Promise<{
    locale: string;
    slug?: string[];
  }>;
}

export async function generateStaticParams() {
  // Tracks that are not published on the site get no routes.
  const versionedParams = source
    .generateParams('slug', 'locale')
    .filter((p) => {
      const first = Array.isArray(p.slug) ? p.slug[0] : undefined;
      return !isValidVersionTrack(first) || isPublicTrack(first);
    });

  // For every stable track page ['v0.3', ...rest], also generate the unversioned alias [...rest]
  const unversionedParams = versionedParams
    .filter((p) => Array.isArray(p.slug) && p.slug[0] === DEFAULT_DOC_TRACK)
    .map((p) => ({
      locale: p.locale,
      slug: (p.slug as string[]).slice(1),
    }));

  return [...versionedParams, ...unversionedParams];
}

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const { locale, slug = [] } = await params;
  setRequestLocale(locale);

  const { page, isFallback, isExplicitTrack, track, cleanSlug } = resolveDocPage(slug, locale);

  if (!page || !isPublicTrack(track)) {
    return {
      title: 'Documentation Not Found | chatflow-agent',
    };
  }

  const seo = resolveDocSeo({
    track,
    cleanSlug,
    locale,
    isExplicitTrack,
    isFallback,
  });

  const title = buildDocTitle(page.data.title, track);
  const description = buildDocDescription(page.data.description ?? '', track);
  const social = createSocialMetadata({
    title: `${title} | chatflow-agent`,
    description,
    url: seo.canonicalUrl,
    locale,
  });

  return {
    title,
    description,
    alternates: {
      canonical: seo.canonicalUrl,
      languages: seo.languages,
    },
    robots: seo.robots,
    openGraph: social.openGraph,
    twitter: social.twitter,
  };
}

export default async function Page({ params }: PageProps) {
  const { locale, slug = [] } = await params;
  setRequestLocale(locale);

  const { page, targetSlug, isFallback, track, cleanSlug, isExplicitTrack } = resolveDocPage(slug, locale);

  if (!page || !isPublicTrack(track)) {
    notFound();
  }

  const seo = resolveDocSeo({
    track,
    cleanSlug,
    locale,
    isExplicitTrack,
    isFallback,
  });

  const structuredData = getDocStructuredData({
    title: page.data.title,
    description: page.data.description ?? '',
    canonicalUrl: seo.canonicalUrl,
    locale,
    track,
    cleanSlug,
  });

  const MDX = page.data.body;
  const cleanNoticeSlug = targetSlug.join('/');
  const isOutdatedTranslation =
    locale !== DEFAULT_LOCALE &&
    !isFallback &&
    isTranslationOutdated(page.data.sourceHash, getAuthoritativeSourceHash(cleanNoticeSlug));

  return (
    <>
      <JsonLd data={structuredData} />
      <DocsPage toc={page.data.toc} full={page.data.full}>
        <DocsTitle>{page.data.title}</DocsTitle>
        <DocsDescription>{page.data.description}</DocsDescription>

        {/* The overview page of each unsupported track has its own, longer notice. */}
        {DOC_VERSIONS[track].status === 'unsupported' && cleanSlug.length > 0 && (
          <UnsupportedVersionNotice track={track} cleanSlug={cleanSlug} />
        )}

        {isFallback && (
          <TranslationNotice targetLocale={locale} slug={cleanNoticeSlug} />
        )}

        {isOutdatedTranslation && (
          <OutdatedNotice sourceRevision={page.data.sourceRevision} slug={cleanNoticeSlug} />
        )}

        <DocsBody>
          <MDX components={customMdxComponents} />
        </DocsBody>
      </DocsPage>
    </>
  );
}
