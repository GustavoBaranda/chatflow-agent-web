'use client';

import { useMemo, type ReactNode } from 'react';
import { usePathname } from 'next/navigation';
import { DocsLayout } from 'fumadocs-ui/layouts/docs';
import type * as PageTree from 'fumadocs-core/page-tree';
import { VersionSelector } from './VersionSelector';
import { PUBLIC_DOC_TRACKS, type DocVersionTrack } from '@/config/docs-versions';

export interface DocsLayoutClientProps {
  /** Sidebar tree of every public track. */
  trees: Partial<Record<DocVersionTrack, PageTree.Root>>;
  /** Default track tree with unversioned URLs, for /docs/... routes. */
  unversionedTree: PageTree.Root;
  children: ReactNode;
}

export function DocsLayoutClient({ trees, unversionedTree, children }: DocsLayoutClientProps) {
  const pathname = usePathname() || '';

  // Select the isolated tree of the track in the pathname; unversioned routes use the default track
  const activeTree = useMemo(() => {
    const track = PUBLIC_DOC_TRACKS.find((t) => pathname.includes(`/docs/${t}`));
    return (track && trees[track]) || unversionedTree;
  }, [pathname, trees, unversionedTree]);

  return (
    <DocsLayout
      tree={activeTree}
      tabs={false}
      themeSwitch={{
        enabled: false,
      }}
      sidebar={{
        collapsible: true,
        defaultOpenLevel: 2,
        banner: <VersionSelector className="w-full" />,
      }}
      containerProps={{
        style: {
          '--fd-banner-height': '3.5rem',
          '--fd-header-height': '3.5rem',
        } as React.CSSProperties,
      }}
    >
      {children}
    </DocsLayout>
  );
}
