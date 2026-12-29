import { describe, expect, it } from 'vitest';
import { getLegacyDocumentationRedirect } from '@/config/docs-routes-inventory';

const locales = ['en', 'es', 'pt-BR'] as const;

describe('Legacy documentation redirects', () => {
  it.each(locales)('redirects the %s unversioned installation route to the default v0.5 track', (locale) => {
    expect(
      getLegacyDocumentationRedirect(
        `/${locale}/docs/getting-started/installation`,
        locales,
      ),
    ).toBe(`/${locale}/docs/v0.5/getting-started/installation`);
  });

  it.each(locales)('redirects the %s unversioned agents route to the default v0.5 track', (locale) => {
    expect(
      getLegacyDocumentationRedirect(`/${locale}/docs/guides/agents`, locales),
    ).toBe(`/${locale}/docs/v0.5/guides/agents`);
  });

  it.each(locales)('redirects the %s release URLs of 0.5.0 (v0.5.0, 0.5.0) to the v0.5 track', (locale) => {
    expect(
      getLegacyDocumentationRedirect(`/${locale}/docs/v0.5.0/guides/testing`, locales),
    ).toBe(`/${locale}/docs/v0.5/guides/testing`);
    expect(getLegacyDocumentationRedirect(`/${locale}/docs/0.5.0`, locales)).toBe(`/${locale}/docs/v0.5`);
  });

  it.each(locales)('redirects the %s release URLs of 0.5.1 (v0.5.1, 0.5.1) to the v0.5 track', (locale) => {
    expect(
      getLegacyDocumentationRedirect(`/${locale}/docs/v0.5.1/guides/testing`, locales),
    ).toBe(`/${locale}/docs/v0.5/guides/testing`);
    expect(getLegacyDocumentationRedirect(`/${locale}/docs/0.5.1`, locales)).toBe(`/${locale}/docs/v0.5`);
  });

  it.each(locales)('redirects the %s release URLs of 0.5.2 (v0.5.2, 0.5.2) to the v0.5 track', (locale) => {
    expect(
      getLegacyDocumentationRedirect(`/${locale}/docs/v0.5.2/guides/testing`, locales),
    ).toBe(`/${locale}/docs/v0.5/guides/testing`);
    expect(getLegacyDocumentationRedirect(`/${locale}/docs/0.5.2`, locales)).toBe(`/${locale}/docs/v0.5`);
  });

  it.each(locales)('redirects the %s release URLs of 0.5.3 (v0.5.3, 0.5.3) to the v0.5 track', (locale) => {
    expect(
      getLegacyDocumentationRedirect(`/${locale}/docs/v0.5.3/guides/testing`, locales),
    ).toBe(`/${locale}/docs/v0.5/guides/testing`);
    expect(getLegacyDocumentationRedirect(`/${locale}/docs/0.5.3`, locales)).toBe(`/${locale}/docs/v0.5`);
  });

  it.each(locales)('redirects legacy RC and full patch URLs (v0.4.0rc1, v0.4.0, v0.3.4) to canonical tracks', (locale) => {
    expect(
      getLegacyDocumentationRedirect(`/${locale}/docs/v0.4.0rc1/guides/agents`, locales),
    ).toBe(`/${locale}/docs/v0.4/guides/agents`);
    expect(
      getLegacyDocumentationRedirect(`/${locale}/docs/v0.4.0rc2/guides/tools`, locales),
    ).toBe(`/${locale}/docs/v0.4/guides/tools`);
    expect(
      getLegacyDocumentationRedirect(`/${locale}/docs/v0.4.0rc3`, locales),
    ).toBe(`/${locale}/docs/v0.4`);
    expect(
      getLegacyDocumentationRedirect(`/${locale}/docs/v0.4.0/getting-started/quickstart`, locales),
    ).toBe(`/${locale}/docs/v0.4/getting-started/quickstart`);
    expect(
      getLegacyDocumentationRedirect(`/${locale}/docs/v0.3.4/guides/agents`, locales),
    ).toBe(`/${locale}/docs/v0.3/guides/agents`);
  });

  it.each(locales)('redirects the current patch release URL (v0.4.1, 0.4.1) to the v0.4 track', (locale) => {
    expect(
      getLegacyDocumentationRedirect(`/${locale}/docs/v0.4.1/guides/tools`, locales),
    ).toBe(`/${locale}/docs/v0.4/guides/tools`);
    expect(getLegacyDocumentationRedirect(`/${locale}/docs/0.4.1`, locales)).toBe(`/${locale}/docs/v0.4`);
  });

  it('does not redirect unknown or canonical versioned paths', () => {
    expect(
      getLegacyDocumentationRedirect('/en/docs/unknown-topic', locales),
    ).toBeUndefined();
    expect(
      getLegacyDocumentationRedirect('/en/docs/v0.3/guides/agents', locales),
    ).toBeUndefined();
    expect(
      getLegacyDocumentationRedirect('/en/docs/v0.4/guides/agents', locales),
    ).toBeUndefined();
    expect(
      getLegacyDocumentationRedirect('/en/docs/v0.5/guides/agents', locales),
    ).toBeUndefined();
  });
});
