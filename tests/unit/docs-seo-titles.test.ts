import { describe, it, expect } from 'vitest';
import {
  MAX_META_DESCRIPTION_LENGTH,
  buildDocDescription,
  buildDocTitle,
  clampMetaDescription,
} from '@/config/docs-seo';
import { source } from '@/lib/source';
import { PUBLIC_DOC_TRACKS, isValidVersionTrack } from '@/config/docs-versions';

describe('Documentation titles and descriptions', () => {
  it('keeps default-track titles and adds the track to other tracks', () => {
    expect(buildDocTitle('Installation', 'v0.5')).toBe('Installation');
    expect(buildDocTitle('Installation', 'v0.4')).toBe('Installation (v0.4)');
    expect(buildDocTitle('Instalação', 'v0.3')).toBe('Instalação (v0.3)');
  });

  it('does not repeat a version the title already names', () => {
    expect(buildDocTitle("What's New in 0.4.0", 'v0.4')).toBe("What's New in 0.4.0");
    expect(buildDocTitle('Documentation Overview (v0.4 Stable)', 'v0.4')).toBe('Documentation Overview (v0.4 Stable)');
    expect(buildDocTitle('Migrating from 0.3.4 to 0.4.0', 'v0.3')).toBe('Migrating from 0.3.4 to 0.4.0');
  });

  it('prefixes non-default track descriptions with the documented SDK release', () => {
    expect(buildDocDescription('Install the SDK.', 'v0.5')).toBe('Install the SDK.');
    expect(buildDocDescription('Install the SDK.', 'v0.4')).toBe('chatflow-agent 0.4.1: Install the SDK.');
    expect(buildDocDescription('Install chatflow-agent v0.4.0 from PyPI.', 'v0.4')).toBe('Install chatflow-agent v0.4.0 from PyPI.');
  });

  it('clamps long descriptions at a word boundary', () => {
    const long = `${'word '.repeat(60)}end`;
    const clamped = clampMetaDescription(long);
    expect(clamped.length).toBeLessThanOrEqual(MAX_META_DESCRIPTION_LENGTH);
    expect(clamped.endsWith('…')).toBe(true);
    expect(clamped).not.toMatch(/\s…$/);
    expect(clampMetaDescription('Short text.')).toBe('Short text.');
  });

  it('gives every published page a unique title and description per locale', () => {
    for (const locale of ['en', 'es', 'pt-BR'] as const) {
      const titles = new Map<string, string>();
      const descriptions = new Map<string, string>();
      for (const page of source.getPages(locale)) {
        const track = page.slugs[0];
        if (!isValidVersionTrack(track) || !PUBLIC_DOC_TRACKS.includes(track)) continue;
        const url = page.url;
        const title = buildDocTitle(page.data.title, track);
        const description = buildDocDescription(page.data.description ?? '', track);
        expect(description.length, `${url} description length`).toBeLessThanOrEqual(MAX_META_DESCRIPTION_LENGTH);
        expect(titles.get(title), `${url} duplicates the title of ${titles.get(title)}`).toBeUndefined();
        expect(descriptions.get(description), `${url} duplicates the description of ${descriptions.get(description)}`).toBeUndefined();
        titles.set(title, url);
        descriptions.set(description, url);
      }
    }
  });
});
