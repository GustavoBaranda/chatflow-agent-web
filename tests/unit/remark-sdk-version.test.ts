import fs from 'node:fs';
import path from 'node:path';
import { describe, it, expect } from 'vitest';
import { DEFAULT_DOC_TRACK, DOC_VERSIONS } from '@/config/docs-versions';
import { remarkSdkVersion } from '@/lib/remark-sdk-version';

const VERSION = DOC_VERSIONS[DEFAULT_DOC_TRACK].sdkVersion;
const CONTENT = path.resolve(import.meta.dirname, '..', '..', 'content');

function mdxFiles(dir: string): string[] {
  return fs
    .readdirSync(dir, { recursive: true, encoding: 'utf8' })
    .filter((name) => name.endsWith('.mdx'))
    .map((name) => path.join(dir, name));
}

describe('remarkSdkVersion', () => {
  it('replaces the placeholder in text, code, links and JSX attributes', () => {
    const tree = {
      type: 'root',
      children: [
        { type: 'code', value: 'pip install chatflow-agent==%SDK_VERSION%' },
        { type: 'link', url: 'https://example.com/v%SDK_VERSION%/a', children: [{ type: 'text', value: 'v%SDK_VERSION%' }] },
        { type: 'mdxJsxFlowElement', attributes: [{ type: 'mdxJsxAttribute', name: 'title', value: '%SDK_VERSION% — Beta' }], children: [] },
      ],
    };
    remarkSdkVersion()(tree);
    expect(JSON.stringify(tree)).not.toContain('SDK_VERSION');
    expect(tree.children[0].value).toBe(`pip install chatflow-agent==${VERSION}`);
    expect(tree.children[1].url).toBe(`https://example.com/v${VERSION}/a`);
    expect(tree.children[2].attributes?.[0].value).toBe(`${VERSION} — Beta`);
  });

  it('is not used where it cannot be replaced: frontmatter and JSX expressions', () => {
    for (const file of mdxFiles(CONTENT)) {
      const source = fs.readFileSync(file, 'utf8');
      const frontmatter = /^---\r?\n[\s\S]*?\r?\n---/.exec(source)?.[0] ?? '';
      expect(frontmatter, file).not.toContain('SDK_VERSION');
      expect(source, file).not.toMatch(/=\{[^}\n]*SDK_VERSION/);
    }
  });

  it('is used by every install pin of the default track', () => {
    for (const locale of ['en', 'es', 'pt-BR']) {
      for (const file of mdxFiles(path.join(CONTENT, 'docs', locale, DEFAULT_DOC_TRACK))) {
        expect(fs.readFileSync(file, 'utf8'), file).not.toMatch(/chatflow-agent(?:\[\w+\])?(?:==|@)\d/);
      }
    }
  });
});
