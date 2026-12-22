'use client';

import dynamic from 'next/dynamic';
import { usePathname } from 'next/navigation';
import type { DefaultSearchDialogProps } from 'fumadocs-ui/components/dialog/search-default';
import { detectTrackFromPathname, type DocVersionTrack } from '@/config/docs-versions';

// The search dialog and its search client are only needed once the dialog opens, so they
// are loaded on demand instead of being part of every page's initial JavaScript.
const DefaultSearchDialog = dynamic(() => import('fumadocs-ui/components/dialog/search-default'), {
  ssr: false,
});

/**
 * Version-Aware Search Dialog component.
 *
 * Automatically detects the current documentation track from the active URL path and
 * scopes queries to it; unversioned routes and pages outside the docs use the default
 * track.
 *
 * Prevents DOM leakage when closed and removes redundant global version tags
 * that duplicate the functional version selector.
 */
export function DocsSearchDialog(props: DefaultSearchDialogProps) {
  const pathname = usePathname() || '';

  const activeTrack: DocVersionTrack = detectTrackFromPathname(pathname);

  // Do not render anything into DOM when dialog is closed to prevent footer leakage above navbar
  if (!props.open) {
    return null;
  }

  return (
    <DefaultSearchDialog
      {...props}
      defaultTag={props.defaultTag ?? activeTrack}
    />
  );
}
