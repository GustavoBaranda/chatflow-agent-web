import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { describe, it, expect } from 'vitest';

const ROOT = path.resolve(import.meta.dirname, '..', '..');
const SCRIPT = path.join(ROOT, 'scripts', 'check-version-sync.mjs');

// v0.5 is registered but not published, so its release must not be required.
const REGISTRY = `export const DOC_VERSIONS = {
  'v0.5': {
    track: 'v0.5',
    sdkVersion: '0.5.0',
    isDefault: false,
    isPublic: false,
  },
  'v0.4': {
    track: 'v0.4',
    sdkVersion: '0.4.1',
    isDefault: true,
    isPublic: true,
  },
  'v0.3': {
    track: 'v0.3',
    sdkVersion: '0.3.4',
    isDefault: false,
    isPublic: true,
  },
};
`;

function makeFixture(files: Record<string, string>): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cf-version-sync-'));
  fs.mkdirSync(path.join(dir, 'src', 'config'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'src', 'config', 'docs-versions.ts'), REGISTRY);
  for (const [name, content] of Object.entries(files)) {
    fs.writeFileSync(path.join(dir, name), content);
  }
  return dir;
}

function run(dir: string) {
  return spawnSync(process.execPath, [SCRIPT, '--root', dir], { encoding: 'utf8' });
}

const GOOD = {
  'README.md': 'Install `chatflow-agent==0.4.1` or `chatflow-agent==0.3.4`.',
  'SECURITY.md': '| v0.4 | `0.4.1` |\n| v0.3 | `0.3.4` |',
  'AGENTS.md': 'Tracks document `0.4.1` and `0.3.4`.',
};

describe('check-version-sync', () => {
  it('passes on the repository', () => {
    const result = spawnSync(process.execPath, [SCRIPT], { encoding: 'utf8' });
    expect(result.status, result.stderr).toBe(0);
  });

  it('passes when every document names the documented releases', () => {
    const dir = makeFixture(GOOD);
    try {
      expect(run(dir).status).toBe(0);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('fails when a document still names the previous patch release', () => {
    const dir = makeFixture({ ...GOOD, 'README.md': 'Install `chatflow-agent==0.4.0` or `chatflow-agent==0.3.4`.' });
    try {
      const result = run(dir);
      expect(result.status).toBe(1);
      expect(result.stderr).toContain('README.md does not mention chatflow-agent==0.4.1');
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('fails when README or SECURITY present a prerelease build', () => {
    const dir = makeFixture({ ...GOOD, 'SECURITY.md': `${GOOD['SECURITY.md']}\n| next | \`0.5.0rc1\` |` });
    try {
      const result = run(dir);
      expect(result.status).toBe(1);
      expect(result.stderr).toContain('SECURITY.md:3 names a prerelease build');
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
