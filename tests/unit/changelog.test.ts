import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';
import {
  buildChangelogRelease,
  formatReleaseDate,
  isStableVersion,
  resolveReleaseTrack,
} from '@/lib/changelog-release';
import { hasChangelogTranslation, resolveChangelog } from '@/lib/changelog';
import { DOC_VERSIONS, ALL_DOC_TRACKS, PUBLIC_DOC_TRACKS } from '@/config/docs-versions';
import { getChangelogStructuredData } from '@/lib/structured-data';
import { replaceSdkVersion } from '@/lib/remark-sdk-version';
import sitemap from '@/app/sitemap';

const ROOT = path.resolve(import.meta.dirname, '..', '..');
const LOCALES = ['en', 'es', 'pt-BR'] as const;
const RELEASE_TAG_RE = /<Release version="([^"]+)" date="([^"]+)">/g;

function readChangelog(locale: string): string {
  return replaceSdkVersion(fs.readFileSync(path.join(ROOT, 'content', 'changelog', locale, 'index.mdx'), 'utf8'));
}

function releasesOf(source: string): Array<{ version: string; date: string }> {
  return Array.from(source.matchAll(RELEASE_TAG_RE), (m) => ({ version: m[1], date: m[2] }));
}

function compareVersions(a: string, b: string): number {
  const pa = a.split('.').map(Number);
  const pb = b.split('.').map(Number);
  for (let i = 0; i < 3; i++) {
    if (pa[i] !== pb[i]) return pa[i] - pb[i];
  }
  return 0;
}

describe('changelog release helpers', () => {
  it('derives anchor, install command, GitHub release link and track from the version', () => {
    const release = buildChangelogRelease('0.4.1', '2026-12-07');
    expect(release.anchorId).toBe('v0.4.1');
    expect(release.installCommand).toBe('pip install chatflow-agent==0.4.1');
    expect(release.githubReleaseUrl).toBe(
      'https://github.com/GustavoBaranda/chatflow-agent/releases/tag/v0.4.1',
    );
    expect(release.track).toBe('v0.4');
  });

  it('maps release lines to documentation tracks only when the site has one', () => {
    expect(resolveReleaseTrack('0.4.0')).toBe('v0.4');
    expect(resolveReleaseTrack('0.3.2')).toBe('v0.3');
    expect(resolveReleaseTrack('0.2.0')).toBeNull();
    expect(resolveReleaseTrack('0.4.0rc1')).toBeNull();
  });

  it('marks exactly the version each public track documents', () => {
    for (const track of PUBLIC_DOC_TRACKS) {
      const documented = DOC_VERSIONS[track].sdkVersion;
      expect(buildChangelogRelease(documented, '2026-01-01').isDocumentedVersion).toBe(true);
    }
    expect(buildChangelogRelease('0.3.3', '2026-10-20').isDocumentedVersion).toBe(false);
  });

  it('does not link releases of tracks that are not published yet', () => {
    for (const track of ALL_DOC_TRACKS.filter((t) => !DOC_VERSIONS[t].isPublic)) {
      const release = buildChangelogRelease(DOC_VERSIONS[track].sdkVersion, '2026-01-01');
      expect(release.track).toBeNull();
      expect(release.isDocumentedVersion).toBe(false);
    }
  });

  it('rejects prerelease versions and malformed dates', () => {
    for (const version of ['0.4.0rc1', '0.4.0b1', '0.4.0a1', '0.4.0.dev1', '0.4', 'v0.4.1']) {
      expect(isStableVersion(version)).toBe(false);
      expect(() => buildChangelogRelease(version, '2026-12-07')).toThrow(/stable/);
    }
    expect(() => buildChangelogRelease('0.4.1', '07/12/2026')).toThrow(/YYYY-MM-DD/);
    expect(() => buildChangelogRelease('0.4.1', '2026-13-45')).toThrow(/YYYY-MM-DD/);
  });

  it('formats dates per locale without shifting the day across time zones', () => {
    expect(formatReleaseDate('2026-12-07', 'en')).toBe('December 7, 2026');
    expect(formatReleaseDate('2026-12-07', 'es')).toBe('7 de diciembre de 2026');
    expect(formatReleaseDate('2026-12-07', 'pt-BR')).toBe('7 de dezembro de 2026');
  });
});

describe('changelog content', () => {
  const sources = Object.fromEntries(LOCALES.map((l) => [l, readChangelog(l)])) as Record<
    (typeof LOCALES)[number],
    string
  >;

  it('lists the same stable releases, with the same dates and order, in every locale', () => {
    const english = releasesOf(sources.en);
    expect(english.length).toBeGreaterThan(0);
    for (const locale of LOCALES) {
      expect(releasesOf(sources[locale])).toEqual(english);
    }
  });

  it('orders releases newest first with consistent dates', () => {
    const releases = releasesOf(sources.en);
    for (let i = 1; i < releases.length; i++) {
      expect(compareVersions(releases[i - 1].version, releases[i].version)).toBeGreaterThan(0);
      expect(releases[i - 1].date >= releases[i].date).toBe(true);
    }
  });

  it('stays coherent with the version registry: every track release has an entry, none is newer than the newest entry', () => {
    const versions = releasesOf(sources.en).map((r) => r.version);
    const newest = versions[0];
    for (const track of ALL_DOC_TRACKS) {
      const sdkVersion = DOC_VERSIONS[track].sdkVersion;
      expect(versions, `${track} documents ${sdkVersion}`).toContain(sdkVersion);
      expect(compareVersions(sdkVersion, newest)).toBeLessThanOrEqual(0);
    }
  });

  it('only contains stable releases and every documented version has an entry', () => {
    const versions = releasesOf(sources.en).map((r) => r.version);
    for (const version of versions) {
      expect(isStableVersion(version)).toBe(true);
    }
    for (const track of ALL_DOC_TRACKS) {
      expect(versions).toContain(DOC_VERSIONS[track].sdkVersion);
    }
  });

  it('does not mention unreleased work', () => {
    for (const locale of LOCALES) {
      expect(sources[locale]).not.toMatch(/unreleased|no publicad|não publicad|\[Unreleased\]/i);
    }
  });

  it('never installs or links an SDK version newer than its newest entry', () => {
    // Announced removals (for example "scheduled for removal in 0.6.0") may name a
    // future version; install commands and SDK links must not.
    const newest = releasesOf(sources.en)[0].version;
    for (const locale of LOCALES) {
      const pinned = Array.from(
        sources[locale].matchAll(/chatflow-agent(?:\[[^\]]+\])?==(\d+\.\d+\.\d+)|\/(?:blob|tag)\/v(\d+\.\d+\.\d+)/g),
        (m) => m[1] ?? m[2],
      );
      expect(pinned.length).toBeGreaterThan(0);
      for (const version of pinned) {
        expect(compareVersions(version, newest), `${locale} pins or links ${version}`).toBeLessThanOrEqual(0);
      }
    }
  });

  it('pins links to the SDK repository to a release tag, never to a moving branch', () => {
    for (const locale of LOCALES) {
      const sdkLinks = sources[locale].match(/https:\/\/github\.com\/GustavoBaranda\/chatflow-agent\/blob\/[^/)]+/g) ?? [];
      expect(sdkLinks.length).toBeGreaterThan(0);
      for (const link of sdkLinks) {
        expect(link).toMatch(/\/blob\/v\d+\.\d+\.\d+$/);
      }
    }
  });

  it('keeps code identifiers identical across translations', () => {
    const codeSpans = (s: string) => s.match(/`[^`]*`/g) ?? [];
    for (const locale of ['es', 'pt-BR'] as const) {
      expect(codeSpans(sources[locale])).toEqual(codeSpans(sources.en));
    }
  });

  it('loads a genuine translation for every launch locale', () => {
    for (const locale of LOCALES) {
      expect(hasChangelogTranslation(locale)).toBe(true);
      const resolved = resolveChangelog(locale);
      expect(resolved?.isFallback).toBe(false);
      expect(resolved?.entry.title.length).toBeGreaterThan(0);
      expect(resolved?.entry.description.length).toBeGreaterThan(0);
    }
  });

  it('falls back to English for a locale without a translation', () => {
    const resolved = resolveChangelog('fr');
    expect(resolved?.isFallback).toBe(true);
    expect(resolved?.entry.info.path).toBe('en/index.mdx');
  });
});

describe('changelog SEO', () => {
  it('provides breadcrumb and WebPage structured data', () => {
    const data = getChangelogStructuredData('es') as { '@graph': Array<Record<string, unknown>> };
    const breadcrumb = data['@graph'].find((n) => n['@type'] === 'BreadcrumbList') as {
      itemListElement: Array<{ name: string }>;
    };
    expect(breadcrumb.itemListElement.map((i) => i.name)).toEqual(['Inicio', 'Historial de versiones']);
    const webPage = data['@graph'].find((n) => n['@type'] === 'WebPage');
    expect(webPage?.url).toBe('https://chatflowagent.org/es/changelog');
  });

  it('lists the changelog in the sitemap for every translated locale with reciprocal alternates', () => {
    const entries = sitemap().filter((e) => e.url.endsWith('/changelog'));
    expect(entries.map((e) => e.url).sort()).toEqual([
      'https://chatflowagent.org/en/changelog',
      'https://chatflowagent.org/es/changelog',
      'https://chatflowagent.org/pt-BR/changelog',
    ]);
    for (const entry of entries) {
      expect(entry.alternates?.languages).toEqual({
        en: 'https://chatflowagent.org/en/changelog',
        es: 'https://chatflowagent.org/es/changelog',
        'pt-BR': 'https://chatflowagent.org/pt-BR/changelog',
        'x-default': 'https://chatflowagent.org/en/changelog',
      });
    }
  });
});

describe('check-i18n audits the changelog tree', () => {
  const script = path.join(ROOT, 'scripts', 'check-i18n.mjs');

  function makeFixture(): string {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cf-changelog-i18n-'));
    fs.mkdirSync(path.join(dir, 'messages'));
    fs.writeFileSync(path.join(dir, 'messages', 'en.json'), JSON.stringify({ k: 'v' }));
    fs.writeFileSync(path.join(dir, 'messages', 'es.json'), JSON.stringify({ k: 'v' }));
    fs.mkdirSync(path.join(dir, 'content', 'changelog', 'en'), { recursive: true });
    fs.mkdirSync(path.join(dir, 'content', 'changelog', 'es'), { recursive: true });
    return dir;
  }

  it('fails when a changelog translation is missing or outdated, and passes when it matches', () => {
    const dir = makeFixture();
    try {
      const en = '---\ntitle: Changelog\ndescription: D\n---\nBody\n';
      fs.writeFileSync(path.join(dir, 'content', 'changelog', 'en', 'index.mdx'), en);
      const run = () => spawnSync(process.execPath, [script, '--root', dir], { encoding: 'utf8' });

      const missing = run();
      expect(missing.status).toBe(1);
      expect(missing.stderr).toContain('MISSING');

      const esPath = path.join(dir, 'content', 'changelog', 'es', 'index.mdx');
      fs.writeFileSync(esPath, '---\ntitle: H\ndescription: D\nsourceRevision: abc1234\nsourceHash: deadbeef\n---\nCuerpo\n');
      const outdated = run();
      expect(outdated.status).toBe(1);
      expect(outdated.stderr).toContain('OUTDATED');

      const hash = crypto.createHash('sha256').update(en, 'utf8').digest('hex');
      fs.writeFileSync(esPath, `---\ntitle: H\ndescription: D\nsourceRevision: abc1234\nsourceHash: ${hash}\n---\nCuerpo\n`);
      expect(run().status).toBe(0);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  }, 90000);
});
