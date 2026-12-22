#!/usr/bin/env node
/**
 * Translation structure check for chatflow-agent-web.
 *
 * `check:i18n` proves that a translation is stamped against the current English revision,
 * not that it says the same thing. This check compares the structure of every translated
 * documentation page with its English source, so a translation that drops a section, a
 * table row, a callout or a code example, or that changes example code, fails the build.
 *
 * Compared per page:
 *   - code blocks: same count and language; Python, shell, JSON, TOML and YAML blocks must
 *     match English once comments are removed (translated comments are allowed). Text and
 *     diagram blocks are compared by count only, since their labels may be translated.
 *   - headings: same number of headings at each level.
 *   - tables: same number of table rows.
 *   - MDX components: same number of Callout, VersionBadge, Card, Tab and Step elements.
 *
 * Usage: node scripts/check-translation-structure.mjs [--root <dir>]
 * Exits with code 1 when any page differs.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootFlagIdx = process.argv.indexOf('--root');
const rootDir =
  rootFlagIdx !== -1 && process.argv[rootFlagIdx + 1]
    ? path.resolve(process.argv[rootFlagIdx + 1])
    : path.resolve(__dirname, '..');

const DOCS_DIR = path.join(rootDir, 'content', 'docs');
const SOURCE_LOCALE = 'en';
const TARGET_LOCALES = ['es', 'pt-BR'];
const CONTENT_COMPARED_LANGS = new Set(['python', 'py', 'bash', 'sh', 'shell', 'json', 'toml', 'yaml', 'yml']);
const COMPONENTS = ['Callout', 'VersionBadge', 'Card', 'Tab', 'Step'];

function listMdx(dir) {
  if (!fs.existsSync(dir)) return [];
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...listMdx(full));
    else if (entry.name.endsWith('.mdx')) out.push(full);
  }
  return out;
}

const PARITY_MARKERS = new Set(['min-version', 'sdk-version', 'executable', 'no-exec']);

/** Index of a `#` comment start outside string literals, or -1. */
function commentStart(line) {
  let quote = '';
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (quote) {
      if (ch === '\\') i += 1;
      else if (ch === quote) quote = '';
    } else if (ch === '"' || ch === "'") {
      quote = ch;
    } else if (ch === '#') {
      return i;
    }
  }
  return -1;
}

/**
 * Normalize a code block for comparison. Comments may be translated, so they are removed;
 * the parity markers that drive SDK validation (`# [min-version: ...]`, `# [executable]`,
 * `# [no-exec: ...]`) are kept by name. One-line docstrings may be translated too.
 */
function normalizeCode(lang, body) {
  const hashComments = lang !== 'json';
  return body
    .split('\n')
    .map((line) => {
      const trimmed = line.trim();
      if (hashComments && trimmed.startsWith('#')) {
        const marker = /^#\s*\[([a-z-]+)/i.exec(trimmed);
        const name = marker ? marker[1].toLowerCase() : '';
        return PARITY_MARKERS.has(name) ? `# [${name}]` : '';
      }
      if (/^("""|\'\'\').*\1$/.test(trimmed) && trimmed.length >= 6) {
        return `${line.slice(0, line.indexOf(trimmed))}"""<docstring>"""`;
      }
      if (hashComments) {
        const idx = commentStart(line);
        if (idx !== -1) return line.slice(0, idx).trimEnd();
      }
      return line.trimEnd();
    })
    .filter((line) => line.trim() !== '')
    .join('\n');
}

function analyze(text) {
  const lines = text.replace(/\r\n/g, '\n').split('\n');
  const codeBlocks = [];
  const headings = {};
  let tableRows = 0;
  let inCode = false;
  let fence = '';
  let lang = '';
  let buffer = [];
  let inFrontmatter = lines[0] === '---';
  const prose = [];

  for (let i = inFrontmatter ? 1 : 0; i < lines.length; i++) {
    const line = lines[i];
    if (inFrontmatter) {
      if (line === '---') inFrontmatter = false;
      continue;
    }
    const fenceMatch = /^\s*(`{3,})\s*([\w-]*)/.exec(line);
    if (!inCode && fenceMatch) {
      inCode = true;
      fence = fenceMatch[1];
      lang = fenceMatch[2].toLowerCase();
      buffer = [];
      continue;
    }
    if (inCode) {
      if (line.trim().startsWith(fence) && line.trim().replace(/`/g, '') === '') {
        codeBlocks.push({ lang, body: buffer.join('\n') });
        inCode = false;
      } else {
        buffer.push(line);
      }
      continue;
    }
    prose.push(line);
    const heading = /^(#{1,6})\s/.exec(line);
    if (heading) headings[heading[1].length] = (headings[heading[1].length] || 0) + 1;
    if (/^\s*\|/.test(line)) tableRows += 1;
  }

  const proseText = prose.join('\n');
  const components = {};
  for (const name of COMPONENTS) {
    components[name] = (proseText.match(new RegExp(`<${name}[\\s>/]`, 'g')) || []).length;
  }
  return { codeBlocks, headings, tableRows, components };
}

function compare(source, target) {
  const problems = [];
  if (source.codeBlocks.length !== target.codeBlocks.length) {
    problems.push(`code blocks: ${target.codeBlocks.length} instead of ${source.codeBlocks.length}`);
  } else {
    source.codeBlocks.forEach((block, i) => {
      const other = target.codeBlocks[i];
      if (block.lang !== other.lang) {
        problems.push(`code block ${i + 1}: language "${other.lang}" instead of "${block.lang}"`);
      } else if (CONTENT_COMPARED_LANGS.has(block.lang)) {
        const a = normalizeCode(block.lang, block.body).split('\n');
        const b = normalizeCode(other.lang, other.body).split('\n');
        if (a.join('\n') !== b.join('\n')) {
          const at = a.findIndex((line, j) => line !== b[j]);
          const line = at === -1 ? Math.min(a.length, b.length) : at;
          problems.push(
            `code block ${i + 1} (${block.lang}) differs from English at code line ${line + 1}: ` +
              `expected ${JSON.stringify(a[line] ?? '<end>')}, found ${JSON.stringify(b[line] ?? '<end>')}`,
          );
        }
      }
    });
  }
  const levels = new Set([...Object.keys(source.headings), ...Object.keys(target.headings)]);
  for (const level of [...levels].sort()) {
    const a = source.headings[level] || 0;
    const b = target.headings[level] || 0;
    if (a !== b) problems.push(`h${level} headings: ${b} instead of ${a}`);
  }
  if (source.tableRows !== target.tableRows) {
    problems.push(`table rows: ${target.tableRows} instead of ${source.tableRows}`);
  }
  for (const name of COMPONENTS) {
    if (source.components[name] !== target.components[name]) {
      problems.push(`<${name}> elements: ${target.components[name]} instead of ${source.components[name]}`);
    }
  }
  return problems;
}

const sourceRoot = path.join(DOCS_DIR, SOURCE_LOCALE);
let failures = 0;
let checked = 0;
for (const sourceFile of listMdx(sourceRoot)) {
  const rel = path.relative(sourceRoot, sourceFile);
  const source = analyze(fs.readFileSync(sourceFile, 'utf8'));
  for (const locale of TARGET_LOCALES) {
    const targetFile = path.join(DOCS_DIR, locale, rel);
    // Missing translations are reported by check:i18n; English fallback is allowed at runtime.
    if (!fs.existsSync(targetFile)) continue;
    checked += 1;
    const problems = compare(source, analyze(fs.readFileSync(targetFile, 'utf8')));
    if (problems.length > 0) {
      failures += 1;
      console.error(`❌ ${locale}/${rel.split(path.sep).join('/')}`);
      for (const problem of problems) console.error(`   - ${problem}`);
    }
  }
}

if (failures > 0) {
  console.error(`\n❌ Translation structure check FAILED: ${failures} of ${checked} translated pages differ from English.`);
  process.exit(1);
}
console.log(`✅ Translation structure check PASSED: ${checked} translated pages match the structure of English.`);
