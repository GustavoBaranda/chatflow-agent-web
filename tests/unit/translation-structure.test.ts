import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { describe, it, expect } from 'vitest';

const ROOT = path.resolve(import.meta.dirname, '..', '..');
const SCRIPT = path.join(ROOT, 'scripts', 'check-translation-structure.mjs');

const ENGLISH = `---
title: Tools
---

import { Callout } from 'fumadocs-ui/components/callout';

## Defining Tools

<Callout type="info" title="Note">
Tools are validated.
</Callout>

| Parameter | Default |
| :--- | :--- |
| \`validate_args\` | \`True\` |

\`\`\`python
# [min-version: 0.4.0]
# [executable]
from chatflow_agent import tool  # Import the decorator

@tool
def add(a: int, b: int) -> int:
    """Add two numbers."""
    return a + b  # Sum

assert add.execute(a=1, b=2) == 3
\`\`\`

\`\`\`text
Runner -> Engine
\`\`\`
`;

const SPANISH_OK = `---
title: Herramientas
---

import { Callout } from 'fumadocs-ui/components/callout';

## Definir Herramientas

<Callout type="info" title="Nota">
Las herramientas se validan.
</Callout>

| Parámetro | Por defecto |
| :--- | :--- |
| \`validate_args\` | \`True\` |

\`\`\`python
# [min-version: 0.4.0]
# [executable]
from chatflow_agent import tool  # Importa el decorador

@tool
def add(a: int, b: int) -> int:
    """Suma dos números."""
    return a + b  # Suma

assert add.execute(a=1, b=2) == 3
\`\`\`

\`\`\`text
Runner -> Motor
\`\`\`
`;

function makeFixture(spanish: string): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cf-translation-structure-'));
  for (const [locale, text] of [
    ['en', ENGLISH],
    ['es', spanish],
  ] as const) {
    const target = path.join(dir, 'content', 'docs', locale, 'v0.5', 'guides');
    fs.mkdirSync(target, { recursive: true });
    fs.writeFileSync(path.join(target, 'tools.mdx'), text);
  }
  return dir;
}

function run(spanish: string) {
  const dir = makeFixture(spanish);
  try {
    return spawnSync(process.execPath, [SCRIPT, '--root', dir], { encoding: 'utf8' });
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

describe('check-translation-structure', () => {
  it('passes when only prose, comments, docstrings and diagram labels are translated', () => {
    const result = run(SPANISH_OK);
    expect(result.status).toBe(0);
    expect(result.stdout).toContain('PASSED');
  });

  it('fails when example code differs from English', () => {
    const result = run(SPANISH_OK.replace('assert add.execute(a=1, b=2) == 3', 'add.execute(a=1, b=2)'));
    expect(result.status).toBe(1);
    expect(result.stderr).toContain('code block 1 (python) differs from English');
  });

  it('fails when a parity marker is missing', () => {
    const result = run(SPANISH_OK.replace('# [executable]\n', ''));
    expect(result.status).toBe(1);
    expect(result.stderr).toContain('code block 1 (python) differs from English');
  });

  it('fails when a section, a table row or a callout is missing', () => {
    const withoutCallout = SPANISH_OK.replace(/<Callout[\s\S]*?<\/Callout>\n/, '');
    const result = run(withoutCallout.replace('## Definir Herramientas\n', '').replace('| `validate_args` | `True` |\n', ''));
    expect(result.status).toBe(1);
    expect(result.stderr).toContain('h2 headings: 0 instead of 1');
    expect(result.stderr).toContain('table rows: 2 instead of 3');
    expect(result.stderr).toContain('<Callout> elements: 0 instead of 1');
  });

  it('fails when a code block is missing', () => {
    const result = run(SPANISH_OK.replace(/```text[\s\S]*?```\n/, ''));
    expect(result.status).toBe(1);
    expect(result.stderr).toContain('code blocks: 1 instead of 2');
  });
});
