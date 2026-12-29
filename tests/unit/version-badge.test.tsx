import React from 'react';
import { describe, it, expect } from 'vitest';
import { renderToString } from 'react-dom/server';
import { VersionBadge } from '@/components/docs/VersionBadge';

describe('VersionBadge Component', () => {
  it('renders the default badge for the default track release (0.5.3, labeled Beta)', () => {
    const html = renderToString(<VersionBadge />);
    expect(html).toContain('Beta (0.5.3)');
    expect(html).toContain('bg-amber-50');
  });

  it('renders a neutral badge for the release that introduced a feature', () => {
    const html = renderToString(<VersionBadge version="0.3.4" status="released" />);
    expect(html).toContain('v0.3.4');
    expect(html).not.toContain('Stable');
    expect(html).toContain('bg-slate-100');
  });

  it('renders deprecated badge when status is deprecated', () => {
    const html = renderToString(<VersionBadge version="0.2.0" status="deprecated" />);
    expect(html).toContain('Deprecated (0.2.0)');
    expect(html).toContain('bg-rose-50');
  });

  it('renders a beta badge for releases published with the Beta label', () => {
    const html = renderToString(<VersionBadge version="0.5.3" status="beta" />);
    expect(html).toContain('Beta (0.5.3)');
    expect(html).toContain('bg-amber-50');
    expect(html).not.toContain('Stable');
  });

  it('renders custom children when provided', () => {
    const html = renderToString(<VersionBadge version="0.4.0" status="released">New in v0.4.0</VersionBadge>);
    expect(html).toContain('New in v0.4.0');
  });
});
