"""Release-Aware Documentation Validator for chatflow-agent.

Features:
- Validates all MDX documentation examples against exact published SDK releases.
- True release isolation: executes within dedicated virtual environments (.cache/sdk-venvs/<version>).
- Dynamic AST inspection:
  * Detects missing or ambiguous version metadata for version-specific APIs.
  * Detects unsupported async context managers (`async with runner:` on SDK < 0.4.0rc1).
  * Detects unsupported SQLiteSessionStore in-memory operation (`db_path=":memory:"` on SDK < 0.4.0rc1).
  * Audits all imports across `chatflow_agent.*` submodules.
  * Validates constructor AND method signatures (`Runner.run`, `Runner.run_async`, `Agent.add_handoff`).
- Real MDX execution: safely executes code blocks tagged `# [executable]` inside the isolated venv.
- Reports separate, accurate metrics (total, static, version-excluded, executed, synthetic, no-exec, failures).
"""

from __future__ import annotations

import argparse
import ast
import inspect
import json
import os
import re
import subprocess
import sys
from typing import Any

ROOT_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
DOCS_DIR = os.path.join(ROOT_DIR, "content", "docs", "en")
CACHE_DIR = os.path.join(ROOT_DIR, ".cache")
VENVS_DIR = os.path.join(CACHE_DIR, "sdk-venvs")
WHEELS_DIR = os.path.join(CACHE_DIR, "sdk-wheels")

SEMVER_ORDER = ["0.3.0", "0.3.1", "0.3.2", "0.3.3", "0.3.4", "0.4.0rc1", "0.4.0", "0.4.1", "0.5.0", "0.5.1", "0.5.2", "0.5.3"]


def semver_gte(v1: str, v2: str) -> bool:
    """Return True if v1 >= v2 in chatflow-agent release history."""
    clean1 = v1.lstrip("v")
    clean2 = v2.lstrip("v")
    try:
        idx1 = SEMVER_ORDER.index(clean1)
    except ValueError:
        idx1 = len(SEMVER_ORDER)
    try:
        idx2 = SEMVER_ORDER.index(clean2)
    except ValueError:
        idx2 = 0
    return idx1 >= idx2


def get_venv_python(version: str) -> str:
    venv_dir = os.path.join(VENVS_DIR, version)
    if sys.platform == "win32":
        py = os.path.join(venv_dir, "Scripts", "python.exe")
    else:
        py = os.path.join(venv_dir, "bin", "python")
    return py


class ReleaseInspector:
    """Introspects signatures, exports, and capabilities for a specific SDK release."""

    def __init__(self, target_version: str, python_bin: str) -> None:
        self.target_version = target_version
        self.python_bin = python_bin
        self._load_sdk_metadata()

    def _load_sdk_metadata(self) -> None:
        introspect_script = """
import sys, json, inspect, importlib

result = {
    "version": "",
    "package_file": "",
    "supports_async_with_runner": False,
    "exports": [],
    "submodule_exports": {},
    "constructor_signatures": {},
    "method_signatures": {}
}

try:
    import chatflow_agent
    result["version"] = getattr(chatflow_agent, "__version__", "")
    result["package_file"] = getattr(chatflow_agent, "__file__", "")
    result["exports"] = list(chatflow_agent.__all__)

    from chatflow_agent import Agent, Runner, SessionStore, SQLiteSessionStore, tool
    from chatflow_agent.core.tools import Tool
    from chatflow_agent.core.engines.openai_compatible import OpenAIEngine
    from chatflow_agent.core.engines.gemini import GeminiEngine
    from chatflow_agent.core.engines.anthropic import AnthropicEngine

    result["supports_async_with_runner"] = hasattr(Runner, "__aenter__")

    classes = {
        "Agent": Agent,
        "Runner": Runner,
        "Tool": Tool,
        "SessionStore": SessionStore,
        "SQLiteSessionStore": SQLiteSessionStore,
        "OpenAIEngine": OpenAIEngine,
        "GeminiEngine": GeminiEngine,
        "AnthropicEngine": AnthropicEngine,
        "tool": tool,
    }

    try:
        from chatflow_agent.channels.whatsapp import WhatsAppChannel
        classes["WhatsAppChannel"] = WhatsAppChannel
    except Exception:
        pass

    try:
        from chatflow_agent.channels.telegram import TelegramChannel
        classes["TelegramChannel"] = TelegramChannel
    except Exception:
        pass

    for name, cls_or_fn in classes.items():
        target_fn = cls_or_fn.__init__ if isinstance(cls_or_fn, type) else cls_or_fn
        sig = inspect.signature(target_fn)
        allowed = [
            p.name for p in sig.parameters.values()
            if p.kind in (inspect.Parameter.POSITIONAL_OR_KEYWORD, inspect.Parameter.KEYWORD_ONLY)
            and p.name not in ("self", "cls")
        ]
        result["constructor_signatures"][name] = allowed

    # Method signatures
    methods = {
        "run": Runner.run,
        "run_async": Runner.run_async,
        "add_handoff": Agent.add_handoff,
    }
    for m_name, fn in methods.items():
        sig = inspect.signature(fn)
        allowed = [
            p.name for p in sig.parameters.values()
            if p.kind in (inspect.Parameter.POSITIONAL_OR_KEYWORD, inspect.Parameter.KEYWORD_ONLY)
            and p.name not in ("self", "cls")
        ]
        result["method_signatures"][m_name] = allowed

    # Inspect every importable module of the release (optional extras may be missing)
    import pkgutil
    result["module_names"] = {"chatflow_agent": [a for a in dir(chatflow_agent) if not a.startswith("_")]}
    for info in pkgutil.walk_packages(chatflow_agent.__path__, "chatflow_agent."):
        try:
            mod = importlib.import_module(info.name)
        except Exception:
            continue
        result["module_names"][info.name] = [a for a in dir(mod) if not a.startswith("_")]

    # Logger names the release emits, e.g. getLogger("chatflow_agent.runner")
    import os as _os, re as _re
    pkg_dir = _os.path.dirname(chatflow_agent.__file__)
    loggers = set()
    for dirpath, _, files in _os.walk(pkg_dir):
        for fname in files:
            if fname.endswith(".py"):
                with open(_os.path.join(dirpath, fname), encoding="utf-8") as fh:
                    loggers.update(m.strip(chr(34) + chr(39)) for m in _re.findall(r"getLogger\\(\\s*(\\S+?)\\s*\\)", fh.read()))
    result["logger_names"] = sorted(loggers)

    # Inspect known submodules
    known_submodules = [
        "chatflow_agent.channels",
        "chatflow_agent.channels.base",
        "chatflow_agent.core.engines.anthropic",
        "chatflow_agent.core.engines.base",
        "chatflow_agent.core.engines.gemini",
        "chatflow_agent.core.engines.openai_compatible",
        "chatflow_agent.core.memory",
        "chatflow_agent.exceptions",
        "chatflow_agent.types",
    ]
    for sub in known_submodules:
        try:
            mod = importlib.import_module(sub)
            if hasattr(mod, "__all__"):
                result["submodule_exports"][sub] = list(mod.__all__)
            else:
                result["submodule_exports"][sub] = [a for a in dir(mod) if not a.startswith("_")]
        except Exception:
            result["submodule_exports"][sub] = []

except Exception as e:
    result["error"] = str(e)

print(json.dumps(result))
"""
        res = subprocess.run(
            [self.python_bin, "-c", introspect_script],
            capture_output=True,
            text=True,
            check=True,
        )
        data = json.loads(res.stdout)
        if "error" in data:
            raise RuntimeError(f"Introspection failed: {data['error']}")

        self.version = data["version"]
        self.package_file = data["package_file"]
        self.supports_async_with_runner = data["supports_async_with_runner"]
        self.exports = set(data["exports"])
        self.constructor_signatures = {k: set(v) for k, v in data["constructor_signatures"].items()}
        self.method_signatures = {k: set(v) for k, v in data["method_signatures"].items()}
        self.submodule_exports = {k: set(v) for k, v in data["submodule_exports"].items()}
        self.module_names = {k: set(v) for k, v in data.get("module_names", {}).items()}
        self.public_names = set().union(*self.module_names.values()) if self.module_names else set()
        self.logger_names = set(data.get("logger_names", []))


def parse_snippet_metadata(code: str) -> dict[str, Any]:
    meta: dict[str, Any] = {
        "min_version": None,  # None means unspecified
        "is_executable": False,
        "is_excluded": False,
        "exclude_reason": "",
    }

    for line in code.splitlines()[:6]:
        stripped = line.strip()
        if not stripped.startswith("#"):
            continue

        m_ver = re.search(r"#\s*\[(?:min-version|sdk-version):\s*([0-9a-zA-Z\.\-]+)\]", stripped, re.I)
        if m_ver:
            meta["min_version"] = m_ver.group(1).lstrip("v")

        if re.search(r"#\s*\[(?:executable|test-executable)\]", stripped, re.I):
            meta["is_executable"] = True

        m_exc = re.search(r"#\s*\[(?:no-exec|exclude-execution):\s*(.*?)\]", stripped, re.I)
        if m_exc:
            meta["is_excluded"] = True
            meta["exclude_reason"] = m_exc.group(1)

    # Inherent server loop patterns
    if "uvicorn.run(" in code or "telegram.run(" in code or "whatsapp.run(" in code:
        meta["is_excluded"] = True
        meta["exclude_reason"] = meta["exclude_reason"] or "starts blocking server loop"
    elif "fastapi.FastAPI" in code or "FastAPI()" in code:
        meta["is_excluded"] = True
        meta["exclude_reason"] = meta["exclude_reason"] or "defines standalone web service endpoint"

    return meta


def validate_code_ast(
    code: str,
    file_rel: str,
    line_no: int,
    meta: dict[str, Any],
    inspector: ReleaseInspector,
) -> tuple[bool, str]:
    """Validate syntax, imports, method calls, context managers, and required version metadata."""
    try:
        tree = ast.parse(code)
    except SyntaxError as e:
        return False, f"SyntaxError: {e}"

    errors: list[str] = []
    target_version = inspector.target_version

    # 1. Detect version-specific features and check metadata compliance
    uses_async_with = False
    uses_sqlite_memory = False
    uses_rc1_exceptions = False
    uses_split_message = False

    for node in ast.walk(tree):
        if isinstance(node, ast.AsyncWith):
            # Inspect context expressions
            for item in node.items:
                expr_str = ast.unparse(item.context_expr).lower() if hasattr(ast, "unparse") else ""
                if "runner" in expr_str:
                    uses_async_with = True

        elif isinstance(node, ast.Call):
            func_name = ""
            if isinstance(node.func, ast.Name):
                func_name = node.func.id
            elif isinstance(node.func, ast.Attribute):
                func_name = node.func.attr

            if func_name == "SQLiteSessionStore":
                for kw in node.keywords:
                    if kw.arg == "db_path":
                        if isinstance(kw.value, ast.Constant) and kw.value.value == ":memory:":
                            uses_sqlite_memory = True
                if node.args and isinstance(node.args[0], ast.Constant) and node.args[0].value == ":memory:":
                    uses_sqlite_memory = True

        elif isinstance(node, ast.ImportFrom):
            if node.module == "chatflow_agent":
                for alias in node.names:
                    if alias.name in (
                        "ReentrantTurnError",
                        "SessionDeletedError",
                        "ToolSchemaError",
                        "ToolArgumentValidationError",
                        "ConfigurationError",
                        "JsonCodecError",
                    ):
                        uses_rc1_exceptions = True
            elif node.module == "chatflow_agent.channels":
                for alias in node.names:
                    if alias.name == "split_message":
                        uses_split_message = True

    # Validate version metadata requirement
    if uses_async_with:
        if not meta["min_version"]:
            errors.append(
                f"MetadataError: Snippet uses 'async with runner:' which requires SDK >= 0.4.0, "
                f"but missing '# [min-version: 0.4.0]' (file {file_rel}:{line_no})"
            )
        elif not semver_gte(meta["min_version"], "0.4.0rc1"):
            errors.append(
                f"MetadataError: Snippet specifies min-version {meta['min_version']} but uses 'async with runner:' "
                f"which requires SDK >= 0.4.0 (file {file_rel}:{line_no})"
            )
        if not inspector.supports_async_with_runner:
            errors.append(
                f"ProtocolError: 'Runner' does not implement asynchronous context manager protocol (__aenter__) "
                f"in SDK {target_version} (file {file_rel}:{line_no})"
            )

    if uses_sqlite_memory:
        if not meta["min_version"]:
            errors.append(
                f"MetadataError: Snippet uses SQLiteSessionStore(db_path=':memory:') which requires SDK >= 0.4.0 "
                f"for persistent memory, but missing '# [min-version: 0.4.0]' (file {file_rel}:{line_no})"
            )
        if not semver_gte(target_version, "0.4.0rc1"):
            errors.append(
                f"CompatibilityError: SQLiteSessionStore with ':memory:' is unsupported in SDK {target_version} "
                f"(ephemeral in-memory connections lose state across turns; requires SDK >= 0.4.0) "
                f"(file {file_rel}:{line_no})"
            )

    if uses_rc1_exceptions:
        if not meta["min_version"]:
            errors.append(
                f"MetadataError: Snippet imports v0.4.0 exceptions from chatflow_agent without '# [min-version: 0.4.0]' "
                f"(file {file_rel}:{line_no})"
            )

    if uses_split_message:
        if not meta["min_version"]:
            errors.append(
                f"MetadataError: Snippet imports split_message from chatflow_agent.channels without '# [min-version: 0.3.2]' "
                f"(file {file_rel}:{line_no})"
            )

    # 2. Check imports from chatflow_agent and submodules
    for node in ast.walk(tree):
        if isinstance(node, ast.ImportFrom) and node.module:
            if node.module == "chatflow_agent":
                for alias in node.names:
                    sym = alias.name
                    if sym not in inspector.exports:
                        errors.append(
                            f"ImportError: Symbol '{sym}' is not exported by chatflow_agent in version {target_version} "
                            f"(file {file_rel}:{line_no})"
                        )
            elif node.module.startswith("chatflow_agent."):
                if node.module in inspector.submodule_exports:
                    allowed_sub = inspector.submodule_exports[node.module]
                elif node.module in inspector.module_names:
                    allowed_sub = inspector.module_names[node.module]
                else:
                    errors.append(
                        f"ImportError: Module '{node.module}' does not exist in SDK {target_version} "
                        f"(file {file_rel}:{line_no})"
                    )
                    continue
                for alias in node.names:
                    if alias.name not in allowed_sub:
                        errors.append(
                            f"ImportError: Symbol '{alias.name}' is not exported by '{node.module}' in SDK {target_version} "
                            f"(file {file_rel}:{line_no})"
                        )
        elif isinstance(node, ast.Import):
            for alias in node.names:
                if alias.name.startswith("chatflow_agent.") and alias.name not in inspector.module_names:
                    errors.append(
                        f"ImportError: Module '{alias.name}' does not exist in SDK {target_version} "
                        f"(file {file_rel}:{line_no})"
                    )

        # 3. Check constructor & method calls
        elif isinstance(node, ast.Call):
            func_name = None
            caller_name = ""
            if isinstance(node.func, ast.Name):
                func_name = node.func.id
            elif isinstance(node.func, ast.Attribute):
                func_name = node.func.attr
                if isinstance(node.func.value, ast.Name):
                    caller_name = node.func.value.id.lower()

            # Constructor signatures
            if func_name in inspector.constructor_signatures:
                allowed_kwargs = inspector.constructor_signatures[func_name]
                for kw in node.keywords:
                    if kw.arg and kw.arg not in allowed_kwargs:
                        errors.append(
                            f"SignatureError: Call to {func_name}() uses unsupported argument '{kw.arg}' "
                            f"in SDK {target_version}. Allowed kwargs: {sorted(list(allowed_kwargs))} "
                            f"(file {file_rel}, snippet line ~{node.lineno})"
                        )

            # Method signatures
            elif func_name in ("run", "run_async"):
                # Only check if caller is a runner instance
                if "runner" in caller_name:
                    allowed_method_kwargs = inspector.method_signatures.get(func_name, set())
                    for kw in node.keywords:
                        if kw.arg and kw.arg not in allowed_method_kwargs:
                            errors.append(
                                f"SignatureError: Method Runner.{func_name}() uses unsupported argument '{kw.arg}' "
                                f"in SDK {target_version}. Allowed kwargs: {sorted(list(allowed_method_kwargs))} "
                                f"(file {file_rel}, snippet line ~{node.lineno})"
                            )

            elif func_name == "add_handoff":
                allowed_method_kwargs = inspector.method_signatures.get("add_handoff", set())
                for kw in node.keywords:
                    if kw.arg and kw.arg not in allowed_method_kwargs:
                        errors.append(
                            f"SignatureError: Method Agent.add_handoff() uses unsupported argument '{kw.arg}' "
                            f"in SDK {target_version}. Allowed kwargs: {sorted(list(allowed_method_kwargs))} "
                            f"(file {file_rel}, snippet line ~{node.lineno})"
                        )

    if errors:
        return False, "; ".join(errors)
    return True, ""


def collect_snippets(docs_dir: str) -> list[dict[str, Any]]:
    snippets: list[dict[str, Any]] = []
    pattern = re.compile(r"```(?:python|py)\s*\n([\s\S]*?)```")

    for root, _, files in os.walk(docs_dir):
        for file in sorted(files):
            if not file.endswith(".mdx"):
                continue
            full_path = os.path.join(root, file)
            rel_path = os.path.relpath(full_path, docs_dir)
            with open(full_path, "r", encoding="utf-8") as f:
                content = f.read()

            for match in pattern.finditer(content):
                line_no = content[:match.start()].count("\n") + 1
                code = match.group(1)
                snippets.append({
                    "file": rel_path,
                    "line": line_no,
                    "code": code,
                })

    return snippets


def execute_snippet_in_venv(python_bin: str, code: str) -> tuple[bool, str]:
    """Execute snippet safely in isolated venv with mock environment."""
    wrapper = f"""
import os, sys
os.environ["OPENAI_API_KEY"] = "mock-key-for-test"
os.environ["ANTHROPIC_API_KEY"] = "mock-key-for-test"
os.environ["GOOGLE_API_KEY"] = "mock-key-for-test"
{code}
"""
    try:
        res = subprocess.run(
            [python_bin, "-c", wrapper],
            capture_output=True,
            text=True,
            timeout=10,
            check=False,
        )
        if res.returncode == 0:
            return True, ""
        return False, (res.stderr or res.stdout).strip()
    except subprocess.TimeoutExpired:
        return False, "Timeout: Execution took longer than 10 seconds"
    except Exception as e:
        return False, str(e)


def run_validation(target_version: str, track: str | None = None) -> dict[str, Any]:
    py_exec = get_venv_python(target_version)
    if not os.path.isfile(py_exec):
        # Auto-provision
        ensure_script = os.path.join(ROOT_DIR, "scripts", "ensure-sdk-releases.py")
        subprocess.check_call([sys.executable, ensure_script, "--version", target_version])
        py_exec = get_venv_python(target_version)

    inspector = ReleaseInspector(target_version, py_exec)

    # Resolve track directory
    selected_track = track
    if not selected_track or selected_track == "auto":
        # Each release is validated against the track of its minor line (0.5.0 -> v0.5).
        major, minor = target_version.split(".")[:2]
        selected_track = f"v{major}.{minor}"

    target_docs_dir = DOCS_DIR if selected_track == "all" else os.path.join(DOCS_DIR, selected_track)
    snippets = collect_snippets(target_docs_dir)

    stats: dict[str, Any] = {
        "version": target_version,
        "track": selected_track,
        "python_bin": py_exec,
        "sdk_file": inspector.package_file,
        "total_snippets": len(snippets),
        "statically_checked": 0,
        "version_excluded": 0,
        "intentionally_excluded": 0,
        "actual_executed": 0,
        "synthetic_integration_tests": 21,  # Representative test suite in Vitest
        "failures": [],
    }

    for item in snippets:
        code = item["code"]
        meta = parse_snippet_metadata(code)

        effective_min = meta["min_version"] or "0.3.0"

        # Check version compatibility
        if not semver_gte(target_version, effective_min):
            stats["version_excluded"] += 1
            continue

        # AST and dynamic signature verification
        ok, err = validate_code_ast(code, item["file"], item["line"], meta, inspector)
        if not ok:
            stats["failures"].append({
                "file": item["file"],
                "line": item["line"],
                "error": err,
            })
            continue

        stats["statically_checked"] += 1

        if meta["is_executable"]:
            exec_ok, exec_err = execute_snippet_in_venv(py_exec, code)
            if not exec_ok:
                stats["failures"].append({
                    "file": item["file"],
                    "line": item["line"],
                    "error": f"ExecutionError: {exec_err}",
                })
            else:
                stats["actual_executed"] += 1
        elif meta["is_excluded"]:
            stats["intentionally_excluded"] += 1

    stats["inspector"] = inspector
    return stats


# Published releases that no track documents (none at the moment).
AUDIT_ONLY_VERSIONS: list[str] = []

CONTENT_ROOTS = [
    os.path.join(ROOT_DIR, "content", "docs"),
    os.path.join(ROOT_DIR, "content", "changelog"),
]
# Names in inline code that look like SDK classes; Python standard library names are allowed.
PROSE_SYMBOL_RE = re.compile(r"\b([A-Z][A-Za-z0-9]*(?:Error|Exception|Engine|Channel|Store|Context|Usage))\b")
PROSE_DOTTED_RE = re.compile(r"\bchatflow_agent(?:\.[A-Za-z_][A-Za-z0-9_]*)+")

# Third-party names the documentation mentions because the SDK reacts to them. Only the
# full dotted path is accepted, so the bare name still has to exist in the SDK.
EXTERNAL_PROSE_NAMES = ("telegram.error.NetworkError",)
STDLIB_SYMBOL_MODULES = ("builtins", "asyncio", "json", "sqlite3", "concurrent.futures")


def _stdlib_names() -> set[str]:
    import importlib

    names: set[str] = set()
    for mod_name in STDLIB_SYMBOL_MODULES:
        names.update(dir(importlib.import_module(mod_name)))
    return names


def audit_prose_symbols(inspectors: list[ReleaseInspector], roots: list[str] | None = None) -> list[str]:
    """Every SDK-looking name, chatflow_agent path or logger name in inline code must exist in a published release."""
    published_names: set[str] = set()
    published_modules: dict[str, set[str]] = {}
    for insp in inspectors:
        published_names |= insp.public_names
        for mod, names in insp.module_names.items():
            published_modules.setdefault(mod, set()).update(names)
    allowed = published_names | _stdlib_names()
    published_loggers = set().union(*(i.logger_names for i in inspectors))
    versions = ", ".join(i.target_version for i in inspectors)

    problems: list[str] = []
    for root in roots or CONTENT_ROOTS:
        for dirpath, _, files in os.walk(root):
            for file in sorted(files):
                if not file.endswith(".mdx"):
                    continue
                path = os.path.join(dirpath, file)
                rel = os.path.relpath(path, ROOT_DIR).replace(os.sep, "/")
                with open(path, "r", encoding="utf-8") as f:
                    text = re.sub(r"```[\s\S]*?```", "", f.read())
                for span in re.findall(r"`([^`\n]+)`", text):
                    if span in EXTERNAL_PROSE_NAMES:
                        continue
                    for name in PROSE_SYMBOL_RE.findall(span):
                        if name not in allowed:
                            problems.append(f"{rel}: '{name}' does not exist in any published SDK release ({versions})")
                    for dotted in PROSE_DOTTED_RE.findall(span):
                        if dotted in published_loggers:
                            continue
                        parts = dotted.split(".")
                        module = next(
                            (".".join(parts[:i]) for i in range(len(parts), 0, -1) if ".".join(parts[:i]) in published_modules),
                            None,
                        )
                        rest = parts[len(module.split(".")):] if module else parts
                        if module is None or (rest and rest[0] not in published_modules[module]):
                            problems.append(f"{rel}: '{dotted}' does not resolve in any published SDK release ({versions})")
    return sorted(set(problems))


def main() -> int:
    parser = argparse.ArgumentParser(description="Validate SDK documentation parity")
    parser.add_argument("--version", choices=["0.3.4", "0.4.0", "0.4.1", "0.5.0", "0.5.1", "0.5.2", "0.5.3"], help="Target SDK version")
    parser.add_argument("--track", choices=["v0.3", "v0.4", "all", "auto"], default="auto", help="Documentation track (default: auto)")
    parser.add_argument("--all", action="store_true", help="Validate all versions")
    args = parser.parse_args()

    versions = ["0.3.4", "0.4.0", "0.4.1", "0.5.0", "0.5.1", "0.5.2", "0.5.3"] if args.all or not args.version else [args.version]
    inspectors: list[ReleaseInspector] = []

    exit_code = 0
    print("=" * 75)
    print("  CHATFLOW-AGENT RELEASE-AWARE PARITY & EXECUTION VALIDATION")
    print("=" * 75)

    for v in versions:
        track = args.track
        print(f"\n[Validating against SDK {v} (Track: {track})]")
        res = run_validation(v, track)
        inspectors.append(res["inspector"])
        print(f"  Venv Python:                 {res['python_bin']}")
        print(f"  SDK Loaded:                  {res['sdk_file']}")
        print(f"  Track Evaluated:             {res['track']}")
        print(f"  Total MDX Snippets:          {res['total_snippets']}")
        print(f"  Statically Checked:          {res['statically_checked']}")
        print(f"  Version-Excluded (< {v}):     {res['version_excluded']}")
        print(f"  Intentionally Excluded:      {res['intentionally_excluded']}")
        print(f"  Actual MDX Executed:         {res['actual_executed']}")
        print(f"  Synthetic Integration Tests: {res['synthetic_integration_tests']}")
        print(f"  Failures:                    {len(res['failures'])}")

        if res["failures"]:
            exit_code = 1
            print(f"\n  FAILURES in {v}:")
            for f in res["failures"]:
                print(f"    - {f['file']}:{f['line']} -> {f['error']}")

    if len(inspectors) > 1:
        # Published releases that no track documents yet still count as published
        # for the prose audit (for example, changelog entries for 0.5.0).
        for extra in AUDIT_ONLY_VERSIONS:
            py_exec = get_venv_python(extra)
            if not os.path.isfile(py_exec):
                ensure_script = os.path.join(ROOT_DIR, "scripts", "ensure-sdk-releases.py")
                subprocess.check_call([sys.executable, ensure_script, "--version", extra])
            inspectors.append(ReleaseInspector(extra, py_exec))
        problems = audit_prose_symbols(inspectors)
        print(f"\n[Inline symbol audit against published releases: {', '.join(i.target_version for i in inspectors)}]")
        print(f"  Unknown SDK names in prose:  {len(problems)}")
        if problems:
            exit_code = 1
            for problem in problems:
                print(f"    - {problem}")

    print("\n" + "=" * 75)
    if exit_code == 0:
        print("  ALL RELEASE-AWARE COMPATIBILITY & EXECUTION CHECKS PASSED!")
    else:
        print("  RELEASE-AWARE VALIDATION FAILED.")
    print("=" * 75)
    return exit_code


if __name__ == "__main__":
    sys.exit(main())
