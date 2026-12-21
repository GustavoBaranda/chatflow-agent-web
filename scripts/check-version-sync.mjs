#!/usr/bin/env node
/**
 * Version Sync Audit for chatflow-agent-web.
 *
 * The documented SDK release of each public track lives in src/config/docs-versions.ts.
 * This check fails when the repository documents that describe supported versions
 * (README, SECURITY, AGENTS) do not name those releases, or when README or SECURITY
 * present a prerelease build as supported.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootFlagIdx = process.argv.indexOf('--root');
const rootDir =
  rootFlagIdx !== -1 && process.argv[rootFlagIdx + 1]
    ? path.resolve(process.argv[rootFlagIdx + 1])
    : path.resolve(__dirname, '..');

const REGISTRY = path.join(rootDir, 'src', 'config', 'docs-versions.ts');
const PRERELEASE_RE = /\b\d+\.\d+\.\d+-?(?:rc|a|b|dev)\d+\b/i;

/** Files that must name every documented release, and how each release must appear. */
const REQUIRED_MENTIONS = [
  { file: 'README.md', pattern: (version) => `chatflow-agent==${version}` },
  { file: 'SECURITY.md', pattern: (version) => `\`${version}\`` },
  { file: 'AGENTS.md', pattern: (version) => `\`${version}\`` },
];
const PRERELEASE_FREE = ['README.md', 'SECURITY.md'];

function readDocumentedReleases() {
  const source = fs.readFileSync(REGISTRY, 'utf8');
  const releases = [];
  const entryRe = /track:\s*'(v\d+\.\d+)',\s*\n\s*sdkVersion:\s*'([^']+)'[\s\S]*?isPublic:\s*(true|false)/g;
  let match;
  while ((match = entryRe.exec(source)) !== null) {
    // Tracks not published on the site are not documented yet.
    if (match[3] === 'true') releases.push({ track: match[1], version: match[2] });
  }
  return releases;
}

const problems = [];
const releases = readDocumentedReleases();
if (releases.length === 0) {
  problems.push(`No track/sdkVersion entries found in ${path.relative(rootDir, REGISTRY)}`);
}

for (const { file, pattern } of REQUIRED_MENTIONS) {
  const filePath = path.join(rootDir, file);
  if (!fs.existsSync(filePath)) {
    problems.push(`${file} is missing`);
    continue;
  }
  const text = fs.readFileSync(filePath, 'utf8');
  for (const { track, version } of releases) {
    if (!text.includes(pattern(version))) {
      problems.push(`${file} does not mention ${pattern(version)} (documented release of ${track})`);
    }
  }
}

for (const file of PRERELEASE_FREE) {
  const filePath = path.join(rootDir, file);
  if (!fs.existsSync(filePath)) continue;
  const lines = fs.readFileSync(filePath, 'utf8').split(/\r?\n/);
  lines.forEach((line, idx) => {
    if (PRERELEASE_RE.test(line)) {
      problems.push(`${file}:${idx + 1} names a prerelease build: ${line.trim()}`);
    }
  });
}

if (problems.length > 0) {
  console.error(`❌ Version sync check FAILED with ${problems.length} problem(s):`);
  for (const problem of problems) console.error(`  - ${problem}`);
  process.exit(1);
}

console.log(
  `✅ Version sync check PASSED (${releases.map((r) => `${r.track}=${r.version}`).join(', ')} in README, SECURITY and AGENTS).`,
);
process.exit(0);
