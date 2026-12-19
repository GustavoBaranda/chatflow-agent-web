import type { ReactNode } from 'react';
import { notFound } from 'next/navigation';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import defaultMdxComponents from 'fumadocs-ui/mdx';
import { History } from 'lucide-react';
import type { Metadata } from 'next';
import { routing } from '@/i18n/routing';
import { SITE_ORIGIN, createSocialMetadata } from '@/config/docs-seo';
import { JsonLd } from '@/components/seo/JsonLd';
import { TranslationNotice } from '@/components/docs/TranslationNotice';
import { Release, type ReleaseLabels } from '@/components/changelog/Release';
import { getChangelogStructuredData } from '@/lib/structured-data';
import { hasChangelogTranslation, resolveChangelog } from '@/lib/changelog';

const CHANGELOG_SOURCE_URL =
  'https://github.com/GustavoBaranda/chatflow-agent-web/blob/main/content/changelog/en/index.mdx';

interface ChangelogPageProps {
  params: Promise<{ locale: string }>;
}

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export async function generateMetadata({ params }: ChangelogPageProps): Promise<Metadata> {
  const { locale } = await params;
  const resolved = resolveChangelog(locale);
  if (!resolved) return {};

  const { entry, isFallback } = resolved;

  const languages: Record<string, string> = {};
  for (const l of routing.locales) {
    if (hasChangelogTranslation(l)) {
      languages[l] = `/${l}/changelog`;
    }
  }
  languages['x-default'] = `/${routing.defaultLocale}/changelog`;

  const social = createSocialMetadata({
    title: `${entry.title} | chatflow-agent`,
    description: entry.description,
    url: `${SITE_ORIGIN}/${locale}/changelog`,
    locale,
  });

  return {
    title: entry.title,
    description: entry.description,
    alternates: {
      canonical: `/${locale}/changelog`,
      languages,
    },
    openGraph: social.openGraph,
    twitter: social.twitter,
    ...(isFallback ? { robots: { index: false, follow: true } } : {}),
  };
}

export default async function ChangelogPage({ params }: ChangelogPageProps) {
  const { locale } = await params;

  if (!routing.locales.includes(locale)) {
    notFound();
  }

  setRequestLocale(locale);
  const resolved = resolveChangelog(locale);
  if (!resolved) {
    notFound();
  }

  const { entry, isFallback } = resolved;
  const t = await getTranslations({ locale, namespace: 'changelog' });

  const labels: ReleaseLabels = {
    documentedIn: (track) => t('documentedIn', { track }),
    githubRelease: t('githubRelease'),
    installCommand: t('installCommand'),
  };

  const MDX = entry.body;
  const components = {
    ...defaultMdxComponents,
    Release: (props: { version: string; date: string; children?: ReactNode }) => (
      <Release {...props} locale={isFallback ? routing.defaultLocale : locale} labels={labels} />
    ),
  };

  return (
    <>
      <JsonLd data={getChangelogStructuredData(locale)} />
      <main id="main-content" className="flex-1">
        <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
          <header className="text-center">
            <div className="inline-flex items-center gap-2 rounded-full border border-primary/20 bg-primary/10 px-3.5 py-1 text-xs font-semibold text-primary">
              <History className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{t('badge')}</span>
            </div>
            <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-foreground sm:text-5xl">
              {entry.title}
            </h1>
            <p className="mx-auto mt-4 max-w-2xl text-base text-muted-foreground sm:text-lg">
              {entry.description}
            </p>
          </header>

          {isFallback ? (
            <TranslationNotice targetLocale={locale} contributeUrl={CHANGELOG_SOURCE_URL} />
          ) : null}

          <article className="prose mt-10 max-w-none">
            <MDX components={components} />
          </article>
        </div>
      </main>
    </>
  );
}
