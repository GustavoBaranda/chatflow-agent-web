#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootFlagIdx = process.argv.indexOf('--root');
const rootDir =
  rootFlagIdx !== -1 && process.argv[rootFlagIdx + 1]
    ? path.resolve(process.argv[rootFlagIdx + 1])
    : path.resolve(__dirname, '..');

const MESSAGES_DIR = path.join(rootDir, 'messages');
const CONTENT_DOCS_DIR = path.join(rootDir, 'content', 'docs');
const CONTENT_CHANGELOG_DIR = path.join(rootDir, 'content', 'changelog');
const AUTHORITATIVE_LOCALE = 'en';
const SOURCE_REVISION_RE = /^[0-9a-f]{7,40}$/;

/**
 * Recursively flatten a nested object into dot-notation paths
 */
function getFlattenedEntries(obj, prefix = '') {
  let entries = [];
  for (const [key, val] of Object.entries(obj)) {
    const fullPath = prefix ? `${prefix}.${key}` : key;
    if (val !== null && typeof val === 'object' && !Array.isArray(val)) {
      entries = entries.concat(getFlattenedEntries(val, fullPath));
    } else {
      entries.push({ key: fullPath, value: val });
    }
  }
  return entries;
}

/**
 * Parse frontmatter from an MDX file content
 */
function parseFrontmatter(content) {
  const match = content.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (!match) return { frontmatter: {}, body: content };
  const rawFm = match[1];
  const body = content.slice(match[0].length);
  const frontmatter = {};
  for (const line of rawFm.split(/\r?\n/)) {
    const colonIndex = line.indexOf(':');
    if (colonIndex > 0) {
      const k = line.slice(0, colonIndex).trim();
      const v = line.slice(colonIndex + 1).trim().replace(/^['"]|['"]$/g, '');
      frontmatter[k] = v;
    }
  }
  return { frontmatter, body };
}

/**
 * Recursively find all files with given extensions in a directory
 */
function findFiles(dir, ext = '.mdx') {
  if (!fs.existsSync(dir)) return [];
  const results = [];
  const list = fs.readdirSync(dir);
  for (const file of list) {
    const fullPath = path.join(dir, file);
    const stat = fs.statSync(fullPath);
    if (stat.isDirectory()) {
      results.push(...findFiles(fullPath, ext));
    } else if (file.endsWith(ext)) {
      results.push(fullPath);
    }
  }
  return results;
}

function calculateSha256(content) {
  return crypto.createHash('sha256').update(content, 'utf8').digest('hex');
}

function detectGitTraceability(dir) {
  try {
    const inside = execFileSync('git', ['-C', dir, 'rev-parse', '--is-inside-work-tree'], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
    if (inside !== 'true') return { available: false, shallow: false };
    const shallow =
      execFileSync('git', ['-C', dir, 'rev-parse', '--is-shallow-repository'], {
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'ignore'],
      }).trim() === 'true';
    return { available: true, shallow };
  } catch {
    return { available: false, shallow: false };
  }
}

function verifyGitSourceRevision(dir, revision, treeRelPosix, enRelativePosix, expectedHash) {
  try {
    execFileSync('git', ['-C', dir, 'cat-file', '-e', `${revision}^{commit}`], {
      stdio: ['ignore', 'ignore', 'ignore'],
    });
  } catch {
    return { ok: false, reason: `commit "${revision}" does not exist in Git history` };
  }
  const gitPath = `${treeRelPosix}/${AUTHORITATIVE_LOCALE}/${enRelativePosix}`;
  let blob;
  try {
    blob = execFileSync('git', ['-C', dir, 'show', `${revision}:${gitPath}`], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    });
  } catch {
    return { ok: false, reason: `"${gitPath}" does not exist at commit "${revision}"` };
  }
  const blobHash = calculateSha256(blob);
  const blobLfHash = calculateSha256(blob.replace(/\r\n/g, '\n'));
  if (blobHash !== expectedHash && blobLfHash !== expectedHash) {
    return {
      ok: false,
      reason: `content of "${gitPath}" at commit "${revision}" does not reproduce sourceHash`,
    };
  }
  return { ok: true };
}

console.log('='.repeat(70));
console.log('  chatflow-agent-web - Translation Completeness & Freshness Audit');
console.log('='.repeat(70));

let hasErrors = false;

// 1. Audit JSON Message Catalogs
console.log('\n[1/3] Auditing JSON Message Catalogs in /messages...');
const enPath = path.join(MESSAGES_DIR, `${AUTHORITATIVE_LOCALE}.json`);
if (!fs.existsSync(enPath)) {
  console.error(`❌ Fatal: Authoritative catalog not found: ${enPath}`);
  process.exit(1);
}

const enCatalog = JSON.parse(fs.readFileSync(enPath, 'utf8'));
const enEntries = getFlattenedEntries(enCatalog);
const enKeys = new Set(enEntries.map((e) => e.key));
console.log(`ℹ️  Authoritative (${AUTHORITATIVE_LOCALE}): ${enKeys.size} translation keys`);

const catalogFiles = fs.readdirSync(MESSAGES_DIR).filter((f) => f.endsWith('.json'));

for (const file of catalogFiles) {
  const locale = path.basename(file, '.json');
  if (locale === AUTHORITATIVE_LOCALE) continue;

  const catalogPath = path.join(MESSAGES_DIR, file);
  let catalog;
  try {
    catalog = JSON.parse(fs.readFileSync(catalogPath, 'utf8'));
  } catch (err) {
    console.error(`❌ ${file}: Invalid JSON syntax - ${err.message}`);
    hasErrors = true;
    continue;
  }

  const entries = getFlattenedEntries(catalog);
  const keys = new Set(entries.map((e) => e.key));

  const missingKeys = [...enKeys].filter((k) => !keys.has(k));
  const extraKeys = [...keys].filter((k) => !enKeys.has(k));
  const emptyKeys = entries.filter((e) => typeof e.value === 'string' && e.value.trim() === '').map((e) => e.key);

  if (missingKeys.length === 0 && extraKeys.length === 0 && emptyKeys.length === 0) {
    console.log(`  ✅ ${locale.padEnd(6)} -> 100% key parity (${keys.size}/${enKeys.size} keys, 0 missing, 0 empty)`);
  } else {
    hasErrors = true;
    console.log(`  ❌ ${locale.padEnd(6)} -> Discrepancies found:`);
    if (missingKeys.length > 0) {
      console.log(`     - Missing keys (${missingKeys.length}):`);
      missingKeys.forEach((k) => console.log(`         • ${k}`));
    }
    if (extraKeys.length > 0) {
      console.log(`     - Extraneous keys (${extraKeys.length}):`);
      extraKeys.forEach((k) => console.log(`         • ${k}`));
    }
    if (emptyKeys.length > 0) {
      console.log(`     - Empty values (${emptyKeys.length}):`);
      emptyKeys.forEach((k) => console.log(`         • ${k}`));
    }
  }
}

// 2. Audit localized MDX content trees (documentation and changelog)
function auditMdxTree(contentDir, stepLabel) {
  const treeRelPosix = path.relative(rootDir, contentDir).split(path.sep).join('/');
  console.log(`\n${stepLabel} Auditing localized MDX tree in /${treeRelPosix}...`);
  if (!fs.existsSync(contentDir)) {
    console.log(`ℹ️  Directory ${treeRelPosix} does not exist. Skipping.`);
  } else {
    const enDocsDir = path.join(contentDir, AUTHORITATIVE_LOCALE);
    if (!fs.existsSync(enDocsDir)) {
      console.log(`ℹ️  No authoritative docs found in ${enDocsDir}. Skipping.`);
    } else {
      const enDocs = findFiles(enDocsDir, '.mdx');
      const gitState = detectGitTraceability(rootDir);
      console.log(
        `ℹ️  Found ${enDocs.length} authoritative English MDX file(s) in ${treeRelPosix}.` +
          (gitState.available && !gitState.shallow
            ? ' (Git sourceRevision traceability: ENABLED)'
            : gitState.shallow
              ? ' (Shallow Git clone detected — skipping historical Git object lookup)'
              : ''),
      );

      const localeDirs = fs
        .readdirSync(contentDir, { withFileTypes: true })
        .filter((d) => d.isDirectory() && d.name !== AUTHORITATIVE_LOCALE)
        .map((d) => d.name);

      for (const locale of localeDirs) {
        const targetDir = path.join(contentDir, locale);
        console.log(`\n  Checking locale: ${locale}`);

        let upToDate = 0;
        let outdated = 0;
        let missing = 0;
        let incomplete = 0;

        for (const enDocPath of enDocs) {
          const relativePath = path.relative(enDocsDir, enDocPath);
          const localizedPath = path.join(targetDir, relativePath);

          if (!fs.existsSync(localizedPath)) {
            missing++;
            hasErrors = true;
            console.error(`    ❌ MISSING: ${relativePath}`);
            continue;
          }

          const enRaw = fs.readFileSync(enDocPath, 'utf8');
          const enHash = calculateSha256(enRaw);

          const locRaw = fs.readFileSync(localizedPath, 'utf8');
          const { frontmatter, body } = parseFrontmatter(locRaw);

          if (!frontmatter.title || !frontmatter.description || body.trim().length === 0) {
            incomplete++;
            hasErrors = true;
            console.error(`    ❌ INCOMPLETE: ${relativePath} (Missing title/description frontmatter or body)`);
          } else if (!frontmatter.sourceHash) {
            incomplete++;
            hasErrors = true;
            console.error(`    ❌ INCOMPLETE: ${relativePath} (Missing sourceHash frontmatter)`);
          } else if (!frontmatter.sourceRevision) {
            incomplete++;
            hasErrors = true;
            console.error(`    ❌ INCOMPLETE: ${relativePath} (Missing sourceRevision frontmatter)`);
          } else if (!SOURCE_REVISION_RE.test(frontmatter.sourceRevision)) {
            incomplete++;
            hasErrors = true;
            console.error(
              `    ❌ INVALID_REVISION: ${relativePath} (sourceRevision "${frontmatter.sourceRevision}" is not a valid 7-40 char Git SHA)`,
            );
          } else if (frontmatter.sourceHash !== enHash) {
            outdated++;
            hasErrors = true;
            console.error(`    ❌ OUTDATED: ${relativePath} (sourceHash differs from current English hash)`);
          } else if (gitState.available && !gitState.shallow) {
            const relPosix = relativePath.split(path.sep).join('/');
            const revCheck = verifyGitSourceRevision(rootDir, frontmatter.sourceRevision, treeRelPosix, relPosix, frontmatter.sourceHash);
            if (!revCheck.ok) {
              incomplete++;
              hasErrors = true;
              console.error(`    ❌ REVISION_MISMATCH: ${relativePath} (${revCheck.reason})`);
            } else {
              upToDate++;
            }
          } else {
            upToDate++;
          }
        }

        console.log(`    Summary for [${locale}]: ${upToDate} up-to-date, ${outdated} outdated, ${incomplete} incomplete, ${missing} missing.`);
      }
    }
  }
}

auditMdxTree(CONTENT_DOCS_DIR, '[2/3]');
auditMdxTree(CONTENT_CHANGELOG_DIR, '[3/3]');

console.log('\n' + '='.repeat(70));
if (hasErrors) {
  console.error('❌ Translation completeness audit FAILED. Please resolve the errors above.');
  process.exit(1);
} else {
  console.log('✅ Translation completeness and freshness audit PASSED with 0 discrepancies.');
  console.log('='.repeat(70));
  process.exit(0);
}
