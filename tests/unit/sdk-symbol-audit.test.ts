import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { describe, it, expect } from 'vitest';

const ROOT_DIR = process.cwd();
const PYTHON_BIN_DIR = process.platform === 'win32' ? 'Scripts' : 'bin';
const PYTHON_BIN_NAME = process.platform === 'win32' ? 'python.exe' : 'python';
const resolveSdkPython = (version: string) =>
  path.resolve(ROOT_DIR, '.cache', 'sdk-venvs', version, PYTHON_BIN_DIR, PYTHON_BIN_NAME);
const PYTHON_34 = resolveSdkPython('0.3.4');
const PYTHON_40 = resolveSdkPython('0.4.0');
const PYTHON_41 = resolveSdkPython('0.4.1');
const PYTHON_52 = resolveSdkPython('0.5.2');

const LOADER_PRELUDE = `
import sys, os, json, importlib.util
spec = importlib.util.spec_from_file_location("val", os.path.abspath("scripts/validate-release-parity.py"))
val = importlib.util.module_from_spec(spec)
spec.loader.exec_module(val)
`;

function runPython(script: string): { status: number | null; stdout: string; stderr: string } {
  const result = spawnSync(PYTHON_41, ['-c', `${LOADER_PRELUDE}\n${script}`], {
    encoding: 'utf-8',
    cwd: ROOT_DIR,
    env: { ...process.env, PYTHONIOENCODING: 'utf-8' },
  });
  return { status: result.status, stdout: result.stdout, stderr: result.stderr };
}

describe('SDK 0.4.1 release provisioning', { timeout: 90000 }, () => {
  it('pins the 0.4.1 wheel to its published PyPI SHA-256 and exposes it as a supported version', () => {
    const source = fs.readFileSync(path.join(ROOT_DIR, 'scripts', 'ensure-sdk-releases.py'), 'utf8');
    expect(source).toContain('"0.4.1": {');
    expect(source).toContain('11edf1de658c354210d9632a84c9db7ae17a342277b838eaa3481414030ebc1e');
    expect(source).toContain('choices=[*SUPPORTED_VERSIONS, "all"]');
  });

  it('provides an isolated 0.4.1 environment that reports version 0.4.1', () => {
    expect(fs.existsSync(PYTHON_41)).toBe(true);
    const result = spawnSync(PYTHON_41, ['-c', 'import chatflow_agent; print(chatflow_agent.__version__)'], {
      encoding: 'utf-8',
    });
    expect(result.stdout.trim()).toBe('0.4.1');
  });
});

describe('SDK symbol audit', { timeout: 90000 }, () => {
  it('rejects imports from modules that do not exist in the target release', () => {
    const result = runPython(`
inspector = val.ReleaseInspector("0.4.1", sys.executable)
meta = val.parse_snippet_metadata("")
cases = {
    "unreleased_module": "from chatflow_agent.testing import ScriptedEngine",
    "plain_import": "import chatflow_agent.testing",
    "unknown_symbol": "from chatflow_agent.core.runner import MaxIterationsError",
    "valid_deep_import": "from chatflow_agent.core.runner import Runner",
    "valid_submodule": "from chatflow_agent.core.engines import resolve_engine",
}
out = {k: val.validate_code_ast(code, "fixture.mdx", 1, meta, inspector) for k, code in cases.items()}
print(json.dumps({k: [ok, err] for k, (ok, err) in out.items()}))
`);
    expect(result.status, result.stderr).toBe(0);
    const out = JSON.parse(result.stdout.trim()) as Record<string, [boolean, string]>;
    expect(out.unreleased_module[0]).toBe(false);
    expect(out.unreleased_module[1]).toContain("Module 'chatflow_agent.testing' does not exist");
    expect(out.plain_import[0]).toBe(false);
    expect(out.unknown_symbol[0]).toBe(false);
    expect(out.unknown_symbol[1]).toContain("'MaxIterationsError' is not exported");
    expect(out.valid_deep_import[0]).toBe(true);
    expect(out.valid_submodule[0]).toBe(true);
  });

  it('flags unpublished SDK names and paths in prose while allowing real names, loggers and stdlib errors', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cf-symbol-audit-'));
    try {
      fs.writeFileSync(
        path.join(dir, 'page.mdx'),
        [
          'Raises `MaxIterationsError` when the loop is exhausted.',
          'Use `chatflow_agent.testing.ScriptedEngine` in tests.',
          'Valid: `CrossLoopTurnError`, `SQLiteSessionStore`, `asyncio.CancelledError`, `JSONDecodeError`.',
          'Valid path: `chatflow_agent.core.runner.Runner`; logger: `chatflow_agent.runner`.',
          'Third party: `telegram.error.NetworkError` is accepted; the bare `NetworkError` is not.',
          '```python',
          'from chatflow_agent import TurnUsage  # code blocks are checked by the import audit instead',
          '```',
        ].join('\n'),
      );
      const result = runPython(`
inspectors = [
    val.ReleaseInspector("0.3.4", r"${PYTHON_34}"),
    val.ReleaseInspector("0.4.0", r"${PYTHON_40}"),
    val.ReleaseInspector("0.4.1", r"${PYTHON_41}"),
]
print(json.dumps(val.audit_prose_symbols(inspectors, [r"${dir}"])))
`);
      expect(result.status, result.stderr).toBe(0);
      const problems = JSON.parse(result.stdout.trim()) as string[];
      // The unpublished path is reported both as a path and through its class name.
      expect(problems).toHaveLength(4);
      expect(problems.some((p) => p.includes("'MaxIterationsError'"))).toBe(true);
      expect(problems.some((p) => p.includes("'ScriptedEngine'"))).toBe(true);
      expect(problems.some((p) => p.includes("'NetworkError'"))).toBe(true);
      expect(problems.some((p) => p.includes("'chatflow_agent.testing.ScriptedEngine'"))).toBe(true);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('finds no unpublished SDK names in the current documentation and changelog', () => {
    // The newest inspector is the release documented by the default v0.5 track.
    const result = runPython(`
inspectors = [
    val.ReleaseInspector("0.3.4", r"${PYTHON_34}"),
    val.ReleaseInspector("0.4.0", r"${PYTHON_40}"),
    val.ReleaseInspector("0.4.1", r"${PYTHON_41}"),
    val.ReleaseInspector("0.5.2", r"${PYTHON_52}"),
]
print(json.dumps(val.audit_prose_symbols(inspectors)))
`);
    expect(result.status, result.stderr).toBe(0);
    expect(JSON.parse(result.stdout.trim())).toEqual([]);
  });
});
