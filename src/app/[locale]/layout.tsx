import { notFound } from 'next/navigation';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { NextIntlClientProvider } from 'next-intl';
import { routing } from '@/i18n/routing';
import { getLanguage } from '@/config/languages';
import { SITE_ORIGIN, createSocialMetadata } from '@/config/docs-seo';
import { Navbar } from '@/components/navigation/Navbar';
import { Footer } from '@/components/navigation/Footer';
import { LocaleHtmlUpdater } from '@/components/navigation/LocaleHtmlUpdater';
import type { Metadata } from 'next';

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;

  const t = await getTranslations({ locale, namespace: 'common' });
  const title = t('homeTitle');
  const description = t('homeDescription');

  const languages = Object.fromEntries(routing.locales.map((l) => [l, `/${l}`]));
  languages['x-default'] = `/${routing.defaultLocale}`;

  const social = createSocialMetadata({
    title: `${title} | chatflow-agent`,
    description,
    url: `${SITE_ORIGIN}/${locale}`,
    locale,
  });

  return {
    title: {
      template: '%s | chatflow-agent',
      default: title,
    },
    description,
    alternates: {
      canonical: `/${locale}`,
      languages,
    },
    openGraph: social.openGraph,
    twitter: social.twitter,
  };
}

export default async function LocaleLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;

  if (!routing.locales.includes(locale)) {
    notFound();
  }

  setRequestLocale(locale);

  const messages = (await import(`../../../messages/${locale}.json`)).default;
  const lang = getLanguage(locale);

  return (
    <NextIntlClientProvider messages={messages} locale={locale}>
      <LocaleHtmlUpdater locale={locale} direction={lang.direction} />
      <Navbar />
      {children}
      <Footer />
    </NextIntlClientProvider>
  );
}
