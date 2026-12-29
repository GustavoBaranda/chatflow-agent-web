# chatflow-agent-web

Official multilingual documentation platform and web portal for [**`chatflow-agent`**](https://github.com/GustavoBaranda/chatflow-agent), the lightweight, contextual Python framework for orchestrating conversational AI agents, stateful multi-agent workflows, and channel integrations.

---

## Overview

`chatflow-agent-web` provides developer documentation, architecture deep dives, runnable code examples, and a release changelog for the `chatflow-agent` Python ecosystem.

The platform is engineered with modern full-stack standards:
- **Versioned Documentation Tracks:** One track per minor release line, each documenting its latest published patch: `v0.5` (latest, default), `v0.4` (previous) and `v0.3` (legacy). Only final releases published on PyPI are documented.
- **Native Multilingual Parity:** 100% topic and code block parity across three launch languages: English (`en`, authoritative source), Spanish (`es`), and Brazilian Portuguese (`pt-BR`).
- **Automated SDK Parity & AST Validation:** Every code snippet is validated against official published Python wheels from PyPI to prevent documentation rot and signature drift.
- **Search & Navigation Architecture:** Version-scoped full-text search powered by Fumadocs and isolated sidebar navigation trees.

> **Note on Deployment Status:** This repository is prepared and verified for local development. No public production deployment is claimed or managed from this workspace.

---

## Supported SDK Versions & Documentation Tracks

| Documentation Track | Documented SDK Release | Status | Indexability (SEO) | Architecture Focus |
| :--- | :--- | :---: | :---: | :--- |
| **`v0.5`** | `chatflow-agent==0.5.3` | **Latest / Beta (default)** | `index, follow` | `MaxIterationsError`, turn logging with `turn_id`, `TurnUsage`, `ScriptedEngine` test engine, `CLIChannel` turn timeout |
| **`v0.4`** | `chatflow-agent==0.4.1` | **Unsupported** | `index, follow` | Turn timeouts and rollback, runtime tool argument validation, native `httpx` Gemini engine, session locks |
| **`v0.3`** | `chatflow-agent==0.3.4` | **Unsupported** | `index, follow` | `google-genai` Gemini engine, SQLite sessions, handoffs |

`chatflow-agent` is in Beta and has no stable release line. `0.5.3`, published on 2026-12-29, is the latest release and the only one that receives fixes; it has breaking changes from `0.4.x`. The `v0.5` track documents it and is the default. `0.4.1` was published with the `Production/Stable` label, but the `0.4` and `0.3` lines are no longer supported by the SDK; their tracks stay online for existing deployments.

The documented release of each track is defined in [`src/config/docs-versions.ts`](src/config/docs-versions.ts), and `pnpm run check:version-sync` keeps this README, the security policy and the agent guidelines in step with it. Patch releases update their track in place and get an entry in the `/[locale]/changelog` page; a new minor release adds a new track. MDX pages write `%SDK_VERSION%` for the current release, and [`remark-sdk-version.ts`](src/lib/remark-sdk-version.ts) replaces it at build time, so install commands follow the registry. The placeholder does not work in frontmatter or in `{...}` expressions.

---

## Supported Launch Languages

The platform adheres to a strict flagless, native naming convention to ensure international accessibility and prevent country-to-language conflation:

1. **English (`en`)** — The authoritative technical source of truth for all content, signatures, and UI strings.
2. **Español (`es`)** — Complete, idiomatic Spanish translation of all 44 versioned topics and the changelog.
3. **Português do Brasil (`pt-BR`)** — Complete, idiomatic Brazilian Portuguese translation of all 44 versioned topics and the changelog.

---

## Technology Stack

Exact versions are pinned in [`package.json`](package.json) and `pnpm-lock.yaml`.

- **Framework:** [Next.js 16](https://nextjs.org/) (App Router, React Server Components first, `proxy.ts` routing)
- **Runtime & Library:** [React 19](https://react.dev/)
- **Documentation Engine:** [Fumadocs](https://fumadocs.vercel.app/) (`fumadocs-core`, `fumadocs-ui`, `fumadocs-mdx`)
- **Internationalization (i18n):** [next-intl 4](https://next-intl.dev/) (locale-prefixed routes, message catalogs per locale)
- **Styling & Design System:** [Tailwind CSS v4](https://tailwindcss.com/) (CSS-first architecture via `@tailwindcss/postcss`)
- **Animations & Icons:** [Framer Motion](https://www.framer.com/motion/), [Lucide React](https://lucide.dev/)
- **Unit & Integration Testing:** [Vitest](https://vitest.dev/)
- **End-to-End Testing:** [Playwright](https://playwright.dev/) (Chromium in CI)
- **Python Parity Validator:** Python 3.10+ isolated virtual environments that check documentation snippets against the published PyPI wheels

---

## Prerequisites & System Requirements

Before running the project locally, verify the following dependencies:

| Tool | Required Version | Purpose |
| :--- | :--- | :--- |
| **Node.js** | `>=20.19.0` (LTS) | Next.js server runtime and tooling |
| **pnpm** | `>=9.15.0` | Strict package manager and dependency resolution |
| **Python** | `>=3.10` | Python runtime for AST parity checks and SDK execution tests |

---

## Getting Started

### 1. Clone the Repository

```bash
git clone https://github.com/GustavoBaranda/chatflow-agent-web.git
cd chatflow-agent-web
```

### 2. Install Node Dependencies

```bash
pnpm install
```

### 3. Provision Isolated SDK Releases for Parity Testing

Download and verify the official PyPI wheels for SDK versions `0.3.4`, `0.4.0`, `0.4.1`, `0.5.0`, `0.5.1`, `0.5.2`, and `0.5.3`:

```bash
python scripts/ensure-sdk-releases.py --version all
```

This caches wheels in `.cache/sdk-wheels/` with cryptographic SHA-256 validation and configures isolated virtual environments in `.cache/sdk-venvs/`.

### 4. Start the Local Development Server

```bash
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser. The root path automatically redirects to your preferred or default locale (`/en`).

---

## Development & Quality Assurance Commands

| Command | Description |
| :--- | :--- |
| `pnpm dev` | Start development server with Turbopack / Webpack |
| `pnpm build` | Generate Fumadocs content collections and compile the production build |
| `pnpm start` | Serve production build locally on port 3001 |
| `pnpm run lint` | Run ESLint across all source files |
| `pnpm run typecheck` | Run TypeScript type checking (`tsc --noEmit`) |
| `pnpm test` | Run the Vitest unit and regression suite |
| `pnpm run test:e2e` | Run the Playwright E2E browser suite (CI runs `--project=chromium`) |
| `pnpm run test:sdk:parity` | Validate documentation snippets against SDK 0.3.4 (v0.3), 0.4.0 and 0.4.1 (v0.4), and 0.5.0, 0.5.1, 0.5.2, and 0.5.3 (v0.5), and audit SDK names mentioned in prose |
| `pnpm run test:sdk:previous` | Validate the v0.4 track against the SDK release it documents |
| `pnpm run check:i18n` | Verify message key parity and translation freshness (`sourceHash`, Git-traceable `sourceRevision`) for docs and changelog |
| `pnpm run check:translations` | Compare each translated docs page with its English source: code examples (comments excluded), headings, table rows, and MDX components |
| `pnpm run check:links` | Audit internal documentation link and version consistency |
| `pnpm run check:topics` | Verify topic synchronization across all languages and version tracks |
| `pnpm run check:stable` | Reject prerelease versions and stability claims in public content |
| `pnpm run check:version-sync` | Check that README, SECURITY and AGENTS name the SDK releases from the version registry |
| `pnpm run verify` | Full quality gate: lint, typecheck, i18n, translation structure, links, topics, release wording, version sync, unit tests, and SDK parity |

---

## Documentation Architecture

```
content/docs/
├── en/                      # Authoritative English documentation baseline
│   ├── v0.3/                # Legacy track (21 topics)
│   ├── v0.4/                # Previous track (23 topics)
│   └── v0.5/                # Latest track, labeled Beta by the SDK (25 topics)
├── es/                      # Spanish translation (same structure)
└── pt-BR/                   # Brazilian Portuguese translation (same structure)
content/changelog/
└── <locale>/index.mdx       # Release history rendered at /[locale]/changelog
```

### Section Taxonomy
1. **Getting Started:** Overview (`index.mdx`), Installation, Quickstart, Core Concepts, and What's New and Migration Guide pages (`v0.5`: 0.4.x → 0.5; `v0.4`: 0.3.4 → 0.4)
2. **Core Architecture:** Agents, Runner Lifecycle, Tools, Sessions & State, Multi-Agent Handoffs, and on `v0.5` Testing with `ScriptedEngine`
3. **Model Providers:** Providers Overview, OpenAI, Anthropic & Gemini, Ollama (Local)
4. **Integrations & Channels:** Webhook, Telegram, WhatsApp
5. **Production Patterns:** Configuration, Deployment, Observability, Security, Error Handling, and on `v0.5` Scope and Limits

---

## Versioning & Translation Policy

1. **Authoritative Source:** English documentation in `content/docs/en/` is the sole technical source of truth.
2. **Deterministic Fallback:** If a localized topic in `es` or `pt-BR` is missing, the router renders the authoritative English version, displays a `TranslationNotice` banner, and sets `<meta name="robots" content="noindex, follow" />` to safeguard SEO against duplicate English content on localized URLs.
3. **Canonical Versioning:** 
   - Documentation routes use explicit track prefixes (e.g., `/[locale]/docs/v0.5/guides/agents`).
   - Unversioned paths (e.g., `/[locale]/docs/guides/agents`) redirect to the default `v0.5` track.
   - Release aliases such as `/[locale]/docs/v0.5.3`, `/[locale]/docs/v0.4.1` or `/[locale]/docs/0.3.4` redirect to their track.
4. **Final Releases Only:** Prerelease builds are never documented or listed; `pnpm run check:stable` enforces this in docs, changelog and UI messages.

---

## Relationship with the Python SDK

`chatflow-agent-web` is the dedicated documentation platform for the [`chatflow-agent`](https://github.com/GustavoBaranda/chatflow-agent) Python library.

- **Authoritative Python SDK Repository:** [https://github.com/GustavoBaranda/chatflow-agent](https://github.com/GustavoBaranda/chatflow-agent)
- **PyPI Package:** [`chatflow-agent`](https://pypi.org/project/chatflow-agent/)
- **Creator & Lead Maintainer:** [Gustavo Baranda](https://github.com/GustavoBaranda)

---

## Contributing

We welcome community contributions, bug reports, and translations! Please read our [**Contributing Guide**](CONTRIBUTING.md) for details on code style, commit conventions, and the pull request workflow.

---

## Security

For vulnerability reporting guidelines and supported version scope, please review our [**Security Policy**](SECURITY.md).

---

## License

The `chatflow-agent-web` website source code and documentation are released under the **MIT License**.

- **Copyright:** Copyright (c) 2026 Gustavo Baranda.
- **Full License Text:** Available in the root [`LICENSE`](LICENSE) file.
- **Python SDK Licensing:** The [`chatflow-agent`](https://github.com/GustavoBaranda/chatflow-agent) Python SDK is an independent project that is also released under the MIT License.
- **Brand & Identifiers:** The MIT License applies to the software and documentation source code and does not grant rights to use the `chatflow-agent` name, logos, or other brand identifiers in a manner that suggests official endorsement or affiliation.
