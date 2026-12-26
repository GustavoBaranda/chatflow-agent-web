# Project Implementation Plan & Governance

**Project:** `chatflow-agent-web`  
**Purpose:** Implementation Roadmap, Milestone Quality Gates, and Open-Source Governance  
**Authoritative SDK Repository:** [https://github.com/GustavoBaranda/chatflow-agent](https://github.com/GustavoBaranda/chatflow-agent)  
**Status:** Initial build phases delivered; the site is public. Ongoing work follows per-release alignment pull requests.  
**Authoritative Language:** English  

---

## 1. Phased Implementation Roadmap

Development is organized into 9 sequential phases (Phases 0 through 8). To ensure stability, each phase has explicit measurable acceptance criteria and quality gates.

> **Absolute Boundary:** No phase shall initiate without explicit user authorization following the review of previous phase deliverables.

```mermaid
flowchart LR
    P0[Phase 0: Planning & Arch] --> P1[Phase 1: Foundation & Tooling]
    P1 --> P2[Phase 2: Multilingual Shell]
    P2 --> P3[Phase 3: Doc Engine & EN Docs]
    P3 --> P4[Phase 4: Spanish & Translation Sync]
    P4 --> P5[Phase 5: Landing & Community]
    P5 --> P6[Phase 6: Open-Source Governance]
    P6 --> P7[Phase 7: Audits & QA]
    P7 --> P8[Phase 8: Release Handover]
```

---

### Phase 0: Architecture, Planning & Policy
* **Goal:** Finalize architectural contracts, technical choices, and contributor rules before creating code.
* **Deliverables:**
  - `ARCHITECTURE.md` (Updated with stable modern versions, Fumadocs + next-intl integration, SEO fallback rules, outdated translation hashing, measurable criteria).
  - `PROJECT_PLAN.md` (Updated with pnpm workflows, measurable acceptance criteria, contributor onboarding).
  - `AGENTS.md` (Operational constraints, Python SDK verification rules, local-only boundaries).
* **Quality Gate & Acceptance Criteria:**
  - 100% alignment on all confirmed decisions (pnpm, explicit `/en/` and `/es/` routing prefixes, SDK source [https://github.com/GustavoBaranda/chatflow-agent](https://github.com/GustavoBaranda/chatflow-agent)).
  - Zero code, zero package installations, zero Git initializations.
  - User review and explicit approval required to transition to Phase 1.

---

### Phase 1: Local Foundation & Core Tooling Setup
* **Goal:** Initialize the local repository environment with modern stable dependencies, strict TypeScript, Tailwind v4, and testing harnesses.
* **Deliverables:**
  - Local Git repository initialization with clean `.gitignore`.
  - Pinned `package.json` (`"packageManager": "pnpm@9.15.0"`, `"engines": { "node": ">=20.19.0", "pnpm": ">=9.15.0" }`).
  - Next.js 16, React 19, Fumadocs v16, and `next-intl` v4 dependencies configured in `package.json`.
  - Strict TypeScript configuration (`tsconfig.json`: `strict: true`, `noImplicitAny: true`, `strictNullChecks: true`).
  - Tailwind CSS v4 setup (`app/globals.css` with `@import "tailwindcss";`, `@theme`, `@source`).
  - ESLint 9 (Flat Config) with TypeScript and accessibility plugins (`eslint-plugin-jsx-a11y`).
  - Prettier configuration (`.prettierrc`, `.prettierignore`) with Tailwind class formatting.
  - Vitest test runner configuration (`vitest.config.ts`).
  - Playwright test runner configuration (`playwright.config.ts`).
  - Root composite verification script: `"verify": "pnpm lint && pnpm typecheck && pnpm test"`.
* **Measurable Acceptance Criteria:**
  - `pnpm run lint` passes with 0 errors and 0 warnings.
  - `pnpm run typecheck` passes with 0 TypeScript compilation errors.
  - Smoke tests execute and pass in both Vitest and Playwright.
  - Zero network publishing or remote git operations.

---

### Phase 2: Multilingual Infrastructure & Application Shell
* **Goal:** Build the locale-aware application shell, middleware with explicit language prefixes, and navigation chrome supporting English (`en`), Spanish (`es`), and Brazilian Portuguese (`pt-BR`).
* **Deliverables:**
  - `src/proxy.ts` configured with `next-intl` routing and `localePrefix: 'always'` (`/en/...`, `/es/...`, `/pt-BR/...`).
  - Redirection logic from `/` to `/en/`, `/es/`, or `/pt-BR/` based on request header negotiation.
  - Extensible language configuration (`src/config/languages.ts`) and base catalogs: `messages/en.json`, `messages/es.json`, `messages/pt-BR.json`.
  - Root layout (`src/app/[locale]/layout.tsx`) with `setRequestLocale(locale)`, async `params` resolution, directional attributes (`dir="ltr"`), dynamic alternates and hreflang for all locales.
  - Visible, accessible Homepage **About** section recognizing Gustavo Baranda as **Creator & Lead Maintainer** ([https://github.com/GustavoBaranda](https://github.com/GustavoBaranda)) and celebrating community contributors.
  - Accessible navigation components:
    - `Navbar` with brand logo, docs links, community links, and theme toggle.
    - `LanguageSelector` dropdown displaying native language names (`English`, `Español`, `Português (Brasil)`) without flags, with full keyboard navigation and active indicator.
    - `MobileDrawer` for responsive viewports with animated hamburger-to-X toggle.
    - `Footer` with MIT license note, repository link, and community links.
* **Measurable Acceptance Criteria:**
  - Navigating to `/` returns a `307` redirect to `/en/`, `/es/`, or `/pt-BR/`.
  - Switching languages via `LanguageSelector` preserves the current pathname across all three languages.
  - 100% key parity across `messages/en.json`, `messages/es.json`, and `messages/pt-BR.json`.
  - All interactive elements pass keyboard focus tests (`focus-visible`).
  - Vitest unit tests verify locale negotiation, language metadata, and message key parity for all three locales.
  - Playwright E2E tests verify language selector functionality, mobile drawer opening/closing, and language switching.

---

### Phase 3: Documentation Engine & Fumadocs Integration
* **Goal:** Integrate Fumadocs, establish the MDX content compilation pipeline, and create the authoritative English documentation baseline.
* **Deliverables:**
  - Fumadocs core and UI integration (`src/lib/source.ts`, `src/app/[locale]/docs/layout.tsx`).
  - Dynamic catch-all MDX route (`src/app/[locale]/docs/[[...slug]]/page.tsx`) supporting Next.js 16 async `params`.
  - Content frontmatter schema validation with Zod (`title`, `description`, `sourceRevision`, `sourceHash`).
  - Custom MDX components: `Callout`, `Card`, `Cards`, `CodeBlock`, `Tabs`, `Steps`.
  - Local search engine integration (Fumadocs Search / Orama route handler).
  - English documentation baseline:
    - Introduction (`content/docs/en/index.mdx`).
    - Installation & Quickstart (`content/docs/en/getting-started/installation.mdx`, `quick-start.mdx`).
    - Core Concepts: Agents, Tools, Sessions, Channels (`content/docs/en/concepts/`).
    - Verified API Reference stubs cross-referenced against [https://github.com/GustavoBaranda/chatflow-agent](https://github.com/GustavoBaranda/chatflow-agent).
* **Measurable Acceptance Criteria:**
  - All English doc pages render with zero hydration mismatches.
  - `Cmd+K` / `Ctrl+K` opens the search modal, indexes content locally, and navigates correctly.
  - All Python code snippets represent syntactically valid Python `>=3.10`.
  - Zero dead internal links.

---

### Phase 4: Localization, Fallbacks & Multilingual Synchronization (ES & pt-BR)
* **Goal:** Implement full Spanish and Brazilian Portuguese documentation localization, fallback handling with SEO protections, and automated translation staleness detection.
* **Deliverables:**
  - 100% UI key parity in `messages/es.json` and `messages/pt-BR.json`.
  - Initial localized documentation sets in `content/docs/es/` and `content/docs/pt-BR/` (Introduction, Quickstart, Core Concepts) containing `sourceRevision` and `sourceHash` frontmatter.
  - Deterministic fallback banner component (`src/components/docs/TranslationNotice.tsx`).
  - Outdated translation banner component (`src/components/docs/OutdatedNotice.tsx`).
  - Fallback logic in `src/app/[locale]/docs/[[...slug]]/page.tsx`:
    - Renders English MDX if localized translation is absent.
    - Injects `TranslationNotice` with link to contribute.
    - Sets `<meta name="robots" content="noindex, follow" />` on fallback pages to prevent duplicate content indexing.
    - Excludes fallback routes from localized `hreflang` alternates and sitemap entries.
  - Translation validation script: `scripts/check-i18n.mjs` (`pnpm run check:i18n`).
* **Measurable Acceptance Criteria:**
  - `pnpm run check:i18n` confirms 100% key parity across `messages/en.json`, `messages/es.json`, and `messages/pt-BR.json`.
  - Auditing detects and reports missing, incomplete, and outdated translation states across JSON catalogs and MDX files.
  - Visiting an untranslated localized slug renders the English fallback with `TranslationNotice` and `noindex` directive.
  - E2E tests verify the fallback notice behavior and contribution link.

---

### Phase 5: Landing Page & Community Pages
* **Goal:** Build the public landing page, changelog, and community hub.
* **Deliverables:**
  - Hero section with library value proposition, copyable installation command, and primary CTA buttons.
  - Feature highlights grid (Agents, Tools, Sessions, Channels) with visual diagram cards.
  - Verified code showcase displaying an authentic Python snippet from `chatflow-agent`.
  - Architectural boundary reservation for future playground (No playground code or dependencies created).
  - Community hub (`src/app/[locale]/community/page.tsx`) with links to GitHub, Discord, and discussions.
  - Changelog page (`src/app/[locale]/changelog/page.tsx`).
* **Measurable Acceptance Criteria:**
  - 100% responsive across mobile (`375px`), tablet (`768px`), and desktop (`1440px`).
  - Dark and light modes fully styled with zero flickering or contrast violations.
  - Code snippets verified against published releases of `chatflow-agent`.
  - Zero extraneous playground dependencies in `package.json`.

---

### Phase 6: Open-Source Governance, Repository Health & CI
* **Goal:** Equip the repository with comprehensive open-source policies, contributor guides, and CI workflows.
* **Deliverables:**
  - Root governance files: `LICENSE` (MIT), `README.md`, `CONTRIBUTING.md`, `TRANSLATING.md`, `CODE_OF_CONDUCT.md`, `SECURITY.md`, `GOVERNANCE.md`, `CHANGELOG.md`.
  - Issue templates (`.github/ISSUE_TEMPLATE/`): Bug report, Feature request, Doc improvement, Translation request.
  - PR template (`.github/PULL_REQUEST_TEMPLATE.md`) with automated checklists.
  - Security and automation policies: `CODEOWNERS`, `dependabot.yml`.
  - GitHub Actions workflows:
    - `ci.yml`: Type checking, linting, formatting check, unit tests, translation check.
    - `e2e.yml`: Playwright automated cross-browser test runner.
    - `codeql.yml`: Automated security scanning.
    - `dependency-review.yml`: Supply chain vulnerability detection.
* **Measurable Acceptance Criteria:**
  - All documentation passes markdown linting and internal link verification.
  - CI workflow configurations pass local validation syntax checks.
  - Repository adheres to Open Source Security Foundation (OpenSSF) best practices.

---

### Phase 7: Quality Assurance, Accessibility Audit & Verification
* **Goal:** Perform deep testing, accessibility compliance audits, and performance tuning against established metrics.
* **Deliverables:**
  - Comprehensive Vitest unit and integration test suite.
  - Playwright E2E suite covering desktop and mobile viewports, search, language switching, and fallbacks.
  - Accessibility audit via `@axe-core/playwright`.
  - Lighthouse performance score validation.
  - Localized sitemap (`sitemap.xml`) and `robots.txt` verification.
* **Measurable Acceptance Criteria:**
  - **Lighthouse Scores:** $\ge 95$ on Desktop, $\ge 90$ on Mobile.
  - **Core Web Vitals:** $\text{LCP} \le 1.2\text{ s}$, $\text{INP} \le 100\text{ ms}$, $\text{CLS} \le 0.05$.
  - **Accessibility:** 0 axe-core violations; 100% keyboard navigable with visible focus states.
  - **Security:** `pnpm audit --audit-level=high` reports 0 vulnerabilities.
  - **Test Coverage:** $\ge 85\%$ coverage on utilities, schemas, and SEO helpers.

---

### Phase 8: Deployment Readiness & Final Review
* **Goal:** Prepare the local application for a future, separately authorized public release and production deployment.
* **Deliverables:**
  - Production build verification (`pnpm run build` succeeds locally with zero warnings).
  - Vercel configuration (`vercel.json`) with security headers (CSP, HSTS, X-Content-Type-Options).
  - Release readiness checklist signed off by the technical lead.
* **Measurable Acceptance Criteria:**
  - Clean static build artifacts generated in `.next/`.
  - Zero secret or environmental credential leakage.
  - Ready for public repository push once explicitly authorized by user.

---

## 2. Comprehensive SEO, Discoverability & Personal Branding Strategy

This strategy is permanently embedded into the roadmap to achieve three primary outcomes:
1. **Adoption:** Facilitate effortless discovery, evaluation, and onboarding for developers and AI engineers seeking Python agent orchestration.
2. **Market Differentiation & Search Positioning:** Organically distinguish `chatflow-agent` from similarly named software (such as "Chatflow" or "Chat Flow") by dominating high-intent technical long-tail queries.
3. **Professional Recognition & Authorship:** Clearly identify **Gustavo Baranda** as the Creator & Lead Maintainer while actively celebrating and acknowledging open-source community contributors.

> **Operational Boundary:** Integrating this SEO strategy into the roadmap defines architecture, standards, and phased milestones. It **does not** authorize premature implementation of future phases (Phases 4 through 8).

### 2.1 Target Search Query Universe
Search intent research defines three distinct keyword clusters:
* **Brand & Authority Queries:** `chatflow-agent`, `chatflow agent python`, `chatflow-agent documentation`, `chatflow-agent GitHub`, `chatflow-agent framework`.
* **Technical Discovery Queries:** `Python AI agents`, `Python AI agent framework`, `Python multi-agent framework`, `Multi-agent orchestration`, `LLM tools and function calling`, `Persistent agent sessions`, `AI agent integrations`, verified SDK real-world use cases.
* **Professional Brand & Author Queries:** `Gustavo Baranda`, `Python development`, `AI agent development`, `Open-source software`, `Software engineering`, `Gustavo Baranda chatflow-agent`.

*(Note: Candidate queries are refined and validated during authorized research phases. Zero keyword stuffing or unverified claims).*

### 2.2 Identity, Authorship & Ecosystem Linking
* **Framework-First Architecture:** Homepage and Documentation prioritize developer enablement, architectural clarity, and verifiable runnable code snippets.
* **Institutional Recognition:** The **About** page elaborates project origins, design philosophy, maintainer background, and open collaboration.
* **Community Visibility:** The **Community** page highlights international contributors and provides direct avenues for participation.
* **Cohesive Cross-Platform Identity:** Maintain synchronous, authentic references across the documentation platform, GitHub repository ([https://github.com/GustavoBaranda/chatflow-agent](https://github.com/GustavoBaranda/chatflow-agent)), PyPI (`chatflow-agent`), and the creator's professional portfolio ([https://github.com/GustavoBaranda](https://github.com/GustavoBaranda)).
* **Authenticity Policy:** No artificial repetition of creator name on technical docs; no fabricated statistics, stars, or contributions.

### 2.3 Permanent Technical SEO Standards
* **Multilingual Architecture:** Authoritative English (`en`), Spanish (`es`), and Brazilian Portuguese (`pt-BR`) with explicit URL routing prefixes (`/en/...`, `/es/...`, `/pt-BR/...`).
* **Canonical & Hreflang:** Bidirectional `hreflang` alternates across all launch locales, canonical URLs on all public routes, and explicit `x-default` pointing to the authoritative English route.
* **Robots & Indexing Controls:** Localized `sitemap.xml` strictly indexable pages; `robots.txt` granting access to public content; explicit `<meta name="robots" content="noindex, follow" />` on fallback pages and `noindex, nofollow` on maintenance and error states.
* **Semantic HTML & Metadata:** Exactly one `<h1>` per page, hierarchical subheadings (`<h2>`, `<h3>`), descriptive anchor text for internal links, and unique meta descriptions.
* **Structured Data (Schema.org):** Verifiable structured JSON-LD for `SoftwareSourceCode`, `SoftwareApplication`, `Person` (Creator & Lead Maintainer), and `BreadcrumbList`.
* **Core Web Vitals:** Strict performance budgets ($\text{LCP} \le 1.2\text{ s}$, $\text{INP} \le 100\text{ ms}$, $\text{CLS} \le 0.05$) with 100% keyboard accessibility and WCAG 2.1 AA compliance.

### 2.4 Technical Documentation SEO
* Every MDX documentation page includes unique frontmatter (`title`, `description`, `sourceRevision`, `sourceHash`).
* Grounded exclusively in verified, published SDK APIs: the default `v0.5` track documents `0.5.2` (a final release labeled Beta by the SDK), the `v0.4` track documents `0.4.1`, and the `v0.3` track documents `0.3.4`; prerelease builds are not documented.

### 2.5 Phase-by-Phase SEO Integration
* **Stage 3 — Resilience:** Semantic HTTP status codes (`200 OK`, `404 Not Found`, `503 Service Unavailable` with `Retry-After`), zero indexation of maintenance states, zero redirect/rewrite loops, and safe error boundary recovery.
* **Stage 4 — Technical Documentation & Content SEO:** Complete MDX documentation trees with localized metadata, internal linking graphs, and homepage CTA connectivity.
* **Stage 5 — Community, Authority & Creator Branding:** Multilingual Community hub, contributor recognition, enhanced About page, and verified PyPI/GitHub/Portfolio ecosystem linking.
* **Stage 6 — Advanced SEO, Competitive Differentiation & Governance:** Search intent analysis, competitive differentiation vs "Chatflow", Schema.org validation, sitemap/robots auditing, Core Web Vitals profiling, and Search Console readiness.
* **Stage 7 — Quality Assurance, Performance & Verification:** Localized sitemap validation, canonical/hreflang verification, accessibility audit with axe-core, and zero broken links.
* **Stage 8 — Publication, Launch & Post-Launch Search Tracking:** Production domain verification, Search Console setup, and ongoing organic search performance tracking (impressions, queries, indexing).

### 2.6 Automated SEO Quality Gates
Before any new public route or documentation page is approved:
1. Unique metadata and canonical URL verified.
2. Valid bidirectional hreflang links verified.
3. Accurate HTTP response code confirmed.
4. Clean semantic HTML and zero broken internal links.
5. Zero unverified SDK claims or keyword stuffing.

---

## 3. Contributor Experience & Open-Source Operating Model

### 2.1 Reproducible Local Environment
To enable frictionless contributions from worldwide developers and technical writers:
1. **Toolchain Pinning:**
   ```json
   "engines": {
     "node": ">=20.19.0",
     "pnpm": ">=9.15.0"
   },
   "packageManager": "pnpm@9.15.0"
   ```
2. **Deterministic Setup:**
   ```bash
   corepack enable
   pnpm install --frozen-lockfile
   pnpm dev
   ```
3. **Single Validation Command:**
   ```bash
   pnpm run verify
   ```
   Runs `pnpm lint`, `pnpm typecheck`, `pnpm check:i18n`, `pnpm check:links`, `pnpm check:topics`, `pnpm check:stable`, `pnpm check:version-sync`, `pnpm test`, and `pnpm test:sdk:parity`.

### 2.2 Translation Contribution Workflow (`TRANSLATING.md`)
1. **Find Work:** Contributors run `pnpm run check:i18n` to identify missing, outdated, or untraceable translations of the docs and the changelog.
2. **Translate Content:**
   - Copy `content/docs/en/[path].mdx` to `content/docs/[locale]/[path].mdx` (or `content/changelog/en/index.mdx` to `content/changelog/[locale]/index.mdx`).
   - Record in `sourceRevision` the short SHA of the latest commit that changed the English file, and in `sourceHash` the hex SHA-256 of that file; the file at that commit must reproduce the hash.
   - Translate title, description, and Markdown prose. Leave code syntax, function names, and Python imports in English.
3. **Validate Locally:**
   ```bash
   pnpm run check:i18n
   pnpm run typecheck
   ```
4. **Submit PR:** Use conventional title: `i18n(es): translate concepts/sessions`.

### 2.3 Mandatory Version Control & Atomic Commit Policy

All development across all phases is governed by this strict version control protocol:

#### 2.3.1 Core Commit Rules
1. **Small, Atomic, and Specific Commits:** Make granular local commits grouped strictly by technical responsibility.
2. **No Monolithic Phase Commits:** Never bundle all changes of an entire phase into a single commit.
3. **Logical Work Units:** Each commit must represent a single, functionally coherent, and easily reviewable unit of work with a clearly identifiable purpose.
4. **Conventional Commits in English:** Format all commit messages in English using the Conventional Commits specification:
   - `feat(scope): description`
   - `fix(scope): description`
   - `refactor(scope): description`
   - `test(scope): description`
   - `docs(scope): description`
   - `chore(scope): description`
5. **Separation of Concerns:** Separate configuration, implementation, testing, documentation, and refactorings when they constitute independent responsibilities. Do not artificially fragment changes that are fundamentally inseparable.
6. **Pre-Commit Verification Workflow:** Before each commit:
   - Review `git status`.
   - Inspect staged changes via `git diff --staged`.
   - Run relevant quality checks (`pnpm run verify`, `lint`, `typecheck`).
   - Confirm that only files directly related to the specific objective of the commit are included.
7. **Clean Staging:** Never include modifications outside the scope of the immediate unit of work.
8. **No AI Attribution Trailers:** Do NOT append `Co-Authored-By` trailers or automated AI tool signatures to commit messages.
9. **Exclusively Local Commits:** Keep all commits strictly local.
10. **Zero Remote Operations:** Do NOT configure remotes, execute `git push`, open PRs, create releases, or deploy the site without explicit user authorization.
11. **History Preservation:** Do NOT rewrite, rebase, or amend previous commits without explicit authorization.

#### 2.3.2 Phase-by-Phase Commit Organization
Each phase must be executed through independent commits grouped by technical responsibility. Commits must never be accumulated until the end of a phase. For example, during Phase 2, commits may include:
- `feat(i18n): configure localized routing`
- `feat(i18n): add translation catalogs`
- `feat(layout): implement localized root layout`
- `feat(navigation): implement responsive navigation`
- `test(i18n): add locale routing tests`

*(Note: These examples are illustrative; the actual sequence and count must reflect the discrete logical units implemented).*

#### 2.3.3 Mandatory Phase Completion Reporting
Before requesting authorization to advance to the next phase, present:
1. Summary of implemented features and deliverables.
2. List of local commits performed with short SHA-1 hashes.
3. Files included in each commit.
4. Tests and verifications executed (with output/results).
5. Output of `git status`.
6. Known issues and pending tasks.
7. Explicit confirmation that no remote operations were performed.
8. Strict phase gate enforcement: wait for explicit user authorization before proceeding.
