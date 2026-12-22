#!/usr/bin/env node

/**
 * Link Integrity & Cross-Version Audit Script for chatflow-agent-web.
 *
 * Verifies internal documentation links across all MDX content trees:
 * 1. Detects broken internal links (pointing to non-existent topics or files).
 * 2. Detects accidental cross-version links (e.g., v0.4 linking to unversioned/v0.3 paths).
 *    Unversioned /docs routes resolve to the default track, so they count as a leak in any track.
 * 5. Checks both Markdown links `[text](href)` and JSX `href="..."` attributes (e.g. on Cards).
 * 3. Validates relative and absolute paths against known topics and file paths.
 * 4. Preserves external links (http/https, mailto, anchors).
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');
const docsDir = path.join(rootDir, 'content', 'docs');
const changelogDir = path.join(rootDir, 'content', 'changelog');

// Unversioned /docs routes redirect to the default track declared in the version registry.
const registrySource = fs.readFileSync(path.join(rootDir, 'src', 'config', 'docs-versions.ts'), 'utf8');
const DEFAULT_TRACK = (registrySource.match(/DEFAULT_DOC_TRACK\s*:\s*DocVersionTrack\s*=\s*'(v\d+\.\d+)'/) || [])[1];
if (!DEFAULT_TRACK) {
  console.error('❌ Could not read DEFAULT_DOC_TRACK from src/config/docs-versions.ts');
  process.exit(1);
}

function getAllMdxFiles(dir) {
  let results = [];
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results = results.concat(getAllMdxFiles(fullPath));
    } else if (entry.name.endsWith('.mdx')) {
      results.push(fullPath);
    }
  }
  return results;
}

// Build index of all existing valid pages across all locales and tracks
function buildPageIndex(files) {
  const index = new Set();
  for (const file of files) {
    const rel = path.relative(docsDir, file).replace(/\\/g, '/');
    // rel: e.g. "en/v0.3/guides/agents.mdx"
    const parts = rel.split('/');
    const locale = parts[0];
    const track = parts[1];
    const rest = parts.slice(2).join('/').replace(/\.mdx$/, '');
    const cleanSlug = rest === 'index' ? '' : rest.replace(/\/index$/, '');

    // Canonical versioned paths
    index.add(`/${locale}/docs/${track}${cleanSlug ? `/${cleanSlug}` : ''}`);
    index.add(`/docs/${track}${cleanSlug ? `/${cleanSlug}` : ''}`);

    // The default track is also served by unversioned alias paths
    if (track === DEFAULT_TRACK) {
      index.add(`/${locale}/docs${cleanSlug ? `/${cleanSlug}` : ''}`);
      index.add(`/docs${cleanSlug ? `/${cleanSlug}` : ''}`);
    }
  }
  return index;
}

function auditLinks() {
  console.log('======================================================================');
  console.log('  chatflow-agent-web - Documentation Link Integrity Audit');
  console.log('======================================================================\n');

  const docFiles = getAllMdxFiles(docsDir);
  const pageIndex = buildPageIndex(docFiles);
  // Changelog pages link into any documentation track, so they are checked
  // for broken targets only (no cross-version rule applies to them).
  const changelogFiles = fs.existsSync(changelogDir) ? getAllMdxFiles(changelogDir) : [];
  // The changelog page exists for every locale that has a changelog translation.
  for (const file of changelogFiles) {
    const locale = path.relative(changelogDir, file).split(path.sep)[0];
    pageIndex.add(`/${locale}/changelog`);
  }
  const files = [...docFiles, ...changelogFiles];
  // Markdown links and JSX href attributes (Cards and other components).
  const linkRegex = /\[([^\]]+)\]\(([^)]+)\)|href="([^"]+)"/g;

  let totalLinks = 0;
  let brokenLinks = 0;
  let crossVersionLeaks = 0;

  for (const file of files) {
    const relPath = path.relative(rootDir, file).replace(/\\/g, '/');
    const content = fs.readFileSync(file, 'utf8');

    // Determine track of current file (e.g. content/docs/en/v0.5/... -> 'v0.5')
    const trackMatch = relPath.match(/\/(v\d+\.\d+)\//);
    const currentTrack = trackMatch ? trackMatch[1] : 'unknown';

    let match;
    while ((match = linkRegex.exec(content)) !== null) {
      const linkText = match[1] ?? 'href attribute';
      const rawHref = (match[2] ?? match[3]).trim();

      // Skip external links and pure hash anchors
      if (
        rawHref.startsWith('http://') ||
        rawHref.startsWith('https://') ||
        rawHref.startsWith('mailto:') ||
        rawHref.startsWith('#')
      ) {
        continue;
      }

      totalLinks++;

      // Clean hash anchors or query parameters from the href
      const [hrefWithoutHash] = rawHref.split(/[?#]/);

      // Check for accidental cross-version links: track content must link only to its own
      // track, never to another track or to unversioned /docs routes (which resolve to the
      // default track).
      if (currentTrack !== 'unknown') {
        const linkedTrack = (hrefWithoutHash.match(/\/docs\/(v\d+\.\d+)(?:\/|$)/) || [])[1];
        const isDocsLink = /^(\/[a-z]{2}(-[A-Z]{2})?)?\/docs(\/|$)/.test(hrefWithoutHash);
        const isLeak = linkedTrack ? linkedTrack !== currentTrack : isDocsLink;
        if (isLeak) {
          console.error(
            `❌ CROSS-VERSION LEAK in [${relPath}]:\n   Link: "${linkText}" -> ${rawHref}\n   Track: ${currentTrack} content must link only to ${currentTrack} routes.\n`
          );
          crossVersionLeaks++;
          continue;
        }
      }

      // Check if target exists in page index
      const exists = pageIndex.has(hrefWithoutHash);
      if (!exists) {
        console.error(
          `❌ BROKEN LINK in [${relPath}]:\n   Link: "${linkText}" -> ${rawHref}\n   Target route does not exist.\n`
        );
        brokenLinks++;
      }
    }
  }

  console.log(`Audited ${totalLinks} internal links across ${files.length} MDX documentation files.`);
  if (brokenLinks === 0 && crossVersionLeaks === 0) {
    console.log('✅ Link integrity audit PASSED: 0 broken links, 0 cross-version leaks.\n');
    return true;
  }

  console.error(
    `❌ Link integrity audit FAILED: ${brokenLinks} broken link(s), ${crossVersionLeaks} cross-version leak(s).\n`
  );
  return false;
}

const success = auditLinks();
process.exit(success ? 0 : 1);

