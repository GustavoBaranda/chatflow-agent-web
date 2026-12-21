import { getVersionPageTree, createUnversionedPageTree } from '@/lib/source';
import { DEFAULT_STABLE_TRACK, PUBLIC_DOC_TRACKS } from '@/config/docs-versions';
import { DocsLayoutClient } from '@/components/docs/DocsLayoutClient';
import type { ReactNode } from 'react';

export default async function Layout({
  params,
  children,
}: {
  params: Promise<{ locale: string }>;
  children: ReactNode;
}) {
  const { locale } = await params;
  const trees = Object.fromEntries(
    PUBLIC_DOC_TRACKS.map((track) => [track, getVersionPageTree(track, locale)]),
  );
  const unversionedTree = createUnversionedPageTree(
    getVersionPageTree(DEFAULT_STABLE_TRACK, locale),
    DEFAULT_STABLE_TRACK,
  );

  return (
    <DocsLayoutClient trees={trees} unversionedTree={unversionedTree}>
      {children}
    </DocsLayoutClient>
  );
}
