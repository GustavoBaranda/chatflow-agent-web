import React from 'react';
import { Tag, Sparkles, AlertOctagon, FlaskConical } from 'lucide-react';
import { DEFAULT_DOC_TRACK, DOC_VERSIONS } from '@/config/docs-versions';

export interface VersionBadgeProps {
  version?: string;
  /** 'released' marks the release that introduced a feature, without saying how mature it is. */
  status?: 'released' | 'beta' | 'prerelease' | 'deprecated';
  children?: React.ReactNode;
  className?: string;
}

const DEFAULT_TRACK_CONFIG = DOC_VERSIONS[DEFAULT_DOC_TRACK];
const DEFAULT_BADGE_STATUS: NonNullable<VersionBadgeProps['status']> =
  DEFAULT_TRACK_CONFIG.status === 'beta' ? 'beta' : 'released';

export function VersionBadge({
  version = DEFAULT_TRACK_CONFIG.sdkVersion,
  status = DEFAULT_BADGE_STATUS,
  children,
  className = '',
}: VersionBadgeProps) {
  const isPrerelease = status === 'prerelease' || version.includes('rc') || version.includes('dev');
  const isDeprecated = status === 'deprecated';
  const isBeta = status === 'beta';

  if (isDeprecated) {
    return (
      <span
        className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium border bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800/60 ${className}`}
        role="status"
        aria-label={`Deprecated in ${version}`}
      >
        <AlertOctagon className="h-3 w-3 shrink-0" aria-hidden="true" />
        <span>{children || `Deprecated (${version})`}</span>
      </span>
    );
  }

  if (isBeta) {
    return (
      <span
        className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium border bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800/60 ${className}`}
        role="status"
        aria-label={`Beta version ${version}`}
      >
        <FlaskConical className="h-3 w-3 shrink-0" aria-hidden="true" />
        <span>{children || `Beta (${version})`}</span>
      </span>
    );
  }

  if (isPrerelease) {
    return (
      <span
        className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium border bg-purple-50 text-purple-700 border-purple-200 dark:bg-purple-950/40 dark:text-purple-300 dark:border-purple-800/60 ${className}`}
        role="status"
        aria-label={`Prerelease feature: ${version}`}
      >
        <Sparkles className="h-3 w-3 shrink-0" aria-hidden="true" />
        <span>{children || `Prerelease (${version})`}</span>
      </span>
    );
  }

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium border bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800/60 dark:text-slate-300 dark:border-slate-700 ${className}`}
      role="status"
      aria-label={`Version ${version}`}
    >
      <Tag className="h-3 w-3 shrink-0" aria-hidden="true" />
      <span>{children || `v${version}`}</span>
    </span>
  );
}
