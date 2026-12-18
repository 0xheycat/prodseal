<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="./assets/banner-dark.svg">
  <source media="(prefers-color-scheme: light)" srcset="./assets/banner-light.svg">
  <img alt="ProdSeal: Deterministic codebase preflight & universal multi-agent production hardening" src="./assets/banner-dark.svg" width="100%">
</picture>

<br/>

[![CI](https://img.shields.io/github/actions/workflow/status/0xheycat/prodseal/ci.yml?style=flat-square&label=CI&logo=github)](https://github.com/0xheycat/prodseal/actions/workflows/ci.yml)
[![npm](https://img.shields.io/npm/v/prodseal?style=flat-square&color=10B981&logo=npm)](https://www.npmjs.com/package/prodseal)
[![Zero Dependencies](https://img.shields.io/badge/dependencies-0-10B981?style=flat-square)](./package.json)
[![Node.js >=20](https://img.shields.io/badge/node-%3E%3D20-09090B?style=flat-square&logo=node.js&logoColor=white)](./package.json)
[![12+ AI Agents](https://img.shields.io/badge/AI_agents-12%2B_supported-09090B?style=flat-square)](#works-everywhere)
[![License: MIT](https://img.shields.io/badge/license-MIT-09090B?style=flat-square)](./LICENSE)

<br/>

**Evidence-led production readiness scanner and universal AI agent hardening skill. Combines zero-dependency deterministic preflight and DOM metrology gates with surgical `P0 -> P3` codebase remediation across Web, API, Database, Financial/Web3 Ledger, AI/MCP, CLI, Mobile, and 3D stacks.**

<br/>

[Quickstart](#60-second-quickstart) · [Works Everywhere](#works-everywhere) · [Live Demo](#terminal-receipt--audit-showcase) · [Architecture](#architecture) · [Deterministic vs AI](#deterministic-code-vs-ai-agent-reasoning) · [Playbooks](#domain-playbooks--standards-mapping) · [CI & SARIF](#github-actions-sarif--baseline-ratcheting) · [CLI Reference](#cli-reference)

<br/><br/>

<img src="./assets/demo.gif" alt="prodseal CLI scan and readiness score demo" width="840" />

</div>

---

## Why ProdSeal?

Linters catch syntax issues but miss broken server-side authorization, client-trusted checkout totals, and unbounded agent loops. Unstructured AI code reviews sound confident while missing leaked secrets, skipping failing tests, or inventing line numbers.

**ProdSeal separates deterministic proof from semantic reasoning:**

1. **Zero-dependency deterministic engine (`node:*` built-ins only):** Fast static preflight, redaction-first secret scanning, anti-gaming gate checks, headless CDP DOM metrology (`320px → 1920px`), and a hard-capped 5-pillar readiness scorer that blocks release on any `P0` or red CI gate.
2. **One canonical skill, 12+ AI agents:** A single source of truth (`skills/prodseal/`) compiles deterministically into native plugins, skills, workspace rules, ChatGPT/Claude project bundles, and a GitHub Action, with zero drift enforced in CI.
3. **Receipts before "done":** Every finding carries a verified `path:line` citation, remediations execute in surgical waves (`Wave 1 → Wave 4`), and the Stop Hook re-runs preflight + native build/type/test gates before stamping `SHIP READY`.

---

## 60-Second Quickstart

```bash
# 1. Run instant deterministic preflight & readiness scoring (zero install, zero dependencies)
npx prodseal scan .

# 2. Install the universal audit & hardening skill into your active AI coding agents
npx prodseal init

# 3. Probe a live local or staging web app for overflow, WCAG 2.2 AA contrast & touch traps
npx prodseal dom-audit http://localhost:3000

# 4. Or install via the open Agent Skills CLI across 35+ compatible agent targets
npx skills add 0xheycat/prodseal
```

Want to check installed agent adapters, refresh them, or score a scan against external CI gates?

```bash
npx prodseal score --scan preflight.json --gates ci-gates.json
npx prodseal doctor --check-drift
npx prodseal update
npx prodseal uninstall
```

---

## Works Everywhere

ProdSeal compiles one canonical skill (`skills/prodseal/`) into native formats for **12+ AI agent platforms and CI**, respecting every platform's frontmatter schema, file path, and byte/character ceiling.

| Platform | Native Path / Artifact | One-Line Install or Activation |
| :--- | :--- | :--- |
| **Google Antigravity** | Root `plugin.json` + `skills/prodseal/SKILL.md`<br/>Workspace: `.agents/skills/prodseal/` | `npx prodseal init --target antigravity`<br/>or load repo as native Antigravity plugin |
| **Claude Code** | `.claude-plugin/{plugin,marketplace}.json`<br/>`.claude/skills/prodseal/SKILL.md` | `/plugin marketplace add 0xheycat/prodseal`<br/>`/plugin install prodseal` or `npx prodseal init --target claude` |
| **Claude.ai (Web & Projects)** | `dist/claude-skill.zip` (top-level `prodseal/` root)<br/>`dist/claude-project-instructions.md` | Upload `dist/claude-skill.zip` in **Settings → Capabilities → Skills**, or paste into Claude Project Instructions |
| **ChatGPT Projects & Custom GPTs** | `dist/chatgpt-project-instructions.md` (`<= 7,800` chars)<br/>`dist/chatgpt-knowledge-playbooks.md` | Paste instructions into Project / Custom GPT + upload knowledge playbooks (and target repo `.zip`) |
| **OpenAI Codex CLI** | `.codex/skills/prodseal/SKILL.md`<br/>`~/.codex/skills/prodseal/SKILL.md` | `npx prodseal init --target codex`<br/>or `npx skills add 0xheycat/prodseal` |
| **Cursor** | `.cursor/rules/prodseal.mdc` (`alwaysApply: false`)<br/>`.cursor/skills/prodseal/SKILL.md` | `npx prodseal init --target cursor`<br/>Invoke via `@prodseal` or Agent-Requested mode |
| **GitHub Copilot** | `.github/prompts/prodseal.prompt.md` (`agent: "agent"`)<br/>`.github/skills/prodseal/SKILL.md` | `npx prodseal init --target copilot`<br/>Run `/prodseal` in VS Code Agent Mode or Coding Agent |
| **Gemini CLI** | Root `gemini-extension.json` + `skills/prodseal/`<br/>`.gemini/skills/prodseal/SKILL.md` | `gemini extensions install https://github.com/0xheycat/prodseal`<br/>*(no root `GEMINI.md`: zero eager turn bloat)* |
| **Windsurf (Cascade)** | `.windsurf/rules/prodseal.md` (`trigger: model_decision`)<br/>`.windsurf/skills/prodseal/SKILL.md` | `npx prodseal init --target windsurf`<br/>Invoke via `@prodseal` or model decision |
| **Cline** | `.clinerules/prodseal.md` (modular, non-destructive)<br/>`.cline/skills/prodseal/SKILL.md` | `npx prodseal init --target cline` |
| **Roo Code** | `.roo/rules/prodseal.md` (modular, non-destructive)<br/>`.roo/skills/prodseal/SKILL.md` | `npx prodseal init --target roo` |
| **OpenCode, Continue & Aider** | `.opencode/skills/prodseal/SKILL.md`<br/>`.continue/rules/prodseal.md` · `aider --read` | `npx prodseal init --target opencode,continue,aider`<br/>or `aider --read .agents/skills/prodseal/SKILL.md` |
| **GitHub Actions CI** | Root `action.yml` (`SARIF 2.1.0` + Step Summary) | `uses: 0xheycat/prodseal@v1` |

- **Zero-clobber guarantee:** `npx prodseal init` and `npx prodseal update` never overwrite user-authored `AGENTS.md`, `CLAUDE.md`, `GEMINI.md`, or `.github/copilot-instructions.md`. Passing `--with-instructions` updates only an idempotent `<!-- prodseal:start --> ... <!-- prodseal:end -->` pointer block.
- **v1.2 hardening:** Expands to **96 deterministic rules (+22)** across polyglot & Web3 stacks (`.sol`, `.vy`, `.move`, `.graphql`, `.gql`, `.proto`), introduces the **Anti-Shallow Cross-Codebase Audit Protocol** with a 4th Adversarial Challenger role and 5th playbook (`security-chains-and-ledger-invariants.md`), adds `ariaHiddenFocusable`, `nonSemanticClickables`, and `securitySignals` to `dom-audit`, supports `triagedSafe` verified-lead triage in `score`, single-pass `--sarif-out`/`--markdown-out`/`--json-out` flags, `npx prodseal update`, `doctor --check-drift`, and relative Markdown link checks.
- **v1.1 hardening:** Added `.NET` / WPF / XAML desktop scanning, Zod `.partial()` default-injection detection, mutating `lint --fix` gate detection, unignored `uploads/` checks, monorepo `testInventory` discovery, CDP console/4xx/5xx & modal/overlay DOM probes, and refined PEM-regex / test-placeholder secret triage.

---

## Terminal Receipt & Audit Showcase

### 1. Deterministic Preflight Receipt

```text
$ npx prodseal scan . --fail-on p0

prodseal v1.2.0  •  deterministic preflight scanner (0 runtime deps)
Target:   acme-commerce-app (184 files scanned in 42ms)
Stacks:   Next.js 15, Hono API, Prisma + PostgreSQL, Stripe, Vercel AI SDK
Playbooks: ui-ux-and-web, backend-data-commerce, ai-agents-cli-native, infra-ci-supply-chain, security-chains-and-ledger-invariants

FINDINGS BY SEVERITY
  P0  CRITICAL   2   (release blocked)
  P1  HIGH       3
  P2  MEDIUM     4
  P3  LOW        2

  [P0] secrets_and_env  (SEC-004 | OWASP A02 | CWE-798)
       src/lib/billing/webhook.ts:14
       Hardcoded webhook signing secret detected: const secret = "[REDACTED:stripe-webhook-secret]"
       Fix: Move secret to server environment variable and rotate compromised key immediately.

  [P0] security_sinks   (SINK-012 | OWASP A03 | CWE-94)
       .github/workflows/preview.yml:27
       Untrusted GitHub event expression interpolated directly inside `run:` shell script.
       Fix: Bind expression through an intermediate `env:` variable and double-quote in shell.

  [P1] gate_bypasses    (GATE-006 | CWE-390)
       src/api/orders/sync.ts:88
       Swallowed empty catch block suppresses payment reconciliation failures.

  [P1] ui_css_traps     (UI-001 | WCAG 2.2 1.4.10)
       src/components/PricingGrid.tsx:41
       Viewport-width class `w-screen` causes horizontal scrollbar overflow on 375px viewports.

5-PILLAR READINESS SCORE
  Build / Types / Tests     16 / 20
  Architecture & Hygiene    11 / 15
  Copy, Slop & Brand        12 / 15
  Security & Data           10 / 25
  Domain Excellence         12 / 25
  ──────────────────────────────────
  TOTAL                     61 / 100   VERDICT: BLOCKED (2 P0 release blockers)

Exit code: 1 (--fail-on p0 triggered)
```

### 2. Sample `P0 → P3` Evidence-Led Audit & 4-Wave Remediation

<details open>
<summary><strong>Expand full P0-P3 Audit Report &amp; Stop-Hook Verification Receipt (<code>61/100 BLOCKED</code> -> <code>97/100 SHIP READY</code>)</strong></summary>

<br/>

#### Key Findings Audited by the Multi-Agent Crew

| ID | Sev | Location | Root Cause & Evidence | Remediation Wave |
| :--- | :---: | :--- | :--- | :---: |
| `P0-01` | **P0** | `src/app/api/checkout/route.ts#L42-L58` | Checkout handler accepts `unitAmount` from client JSON body instead of querying canonical SKU pricing in PostgreSQL (OWASP A04 / A01). | Wave 1 |
| `P0-02` | **P0** | `src/agents/support-loop.ts#L19-L46` | Tool-calling loop lacks `maxSteps` cap, token budget ceiling, and `AbortSignal.timeout` (OWASP LLM06 / LLM10). | Wave 1 |
| `P0-03` | **P0** | `src/lib/billing/webhook.ts#L14` | Hardcoded signing secret `[REDACTED:stripe-webhook-secret]` + missing raw-body HMAC signature verification. | Wave 1 |
| `P1-01` | **P1** | `src/components/PricingGrid.tsx#L41-L67` | `375px` DOM probe measured `div.pricing-grid` overflowing by `+68px` (`min-w-0` missing on flex child) and `36x36px` icon CTA failing WCAG 2.2 AA `2.5.8` target size (`>= 44x44px`). | Wave 2 |
| `P1-02` | **P1** | `src/api/orders/sync.ts#L88-L94` | Empty `catch {}` hides failed ledger writes; lacks transactional idempotency key on retry. | Wave 2 |
| `P2-01` | **P2** | `src/lib/dto/order.ts#L12-L54` | Duplicated Zod order schemas across client and server; raw `PrismaClientKnownRequestError` stack details serialized into HTTP `500` responses. | Wave 3 |
| `P3-01` | **P3** | `src/app/layout.tsx#L22` | Missing OpenGraph metadata image dimensions and `prefers-reduced-motion` guard on hero transitions. | Wave 4 |

#### 4-Wave Surgical Remediation & Stop-Hook CI Receipt

| Wave | Scope | Verification Command | Result |
| :--- | :--- | :--- | :---: |
| **Wave 1** | Server-side price lookup, raw-body HMAC webhook verification, secret rotation, bounded `maxSteps: 8` + `AbortSignal.timeout(20_000)` | `npx prodseal scan . --fail-on p0` | `0 P0` (`exit 0`) |
| **Wave 2** | Atomic Prisma `$transaction` + idempotency key, flex `min-w-0` fix, `44x44px` tap targets & `>= 4.5:1` contrast tokens | `npx prodseal dom-audit http://localhost:3000 --viewport both` | `0 overflow, 0 contrast fails` |
| **Wave 3** | Shared Zod contract in `packages/contracts`, sanitized RFC 9457 error boundary | `npm run typecheck && npm test` | `142/142 passed` |
| **Wave 4** | OG metadata polish, reduced-motion media guard, final Stop-Hook score check | `npx prodseal score --scan preflight.json --gates ci-gates.json` | **`97/100 (SHIP READY)`** |

</details>

---

## Architecture

ProdSeal runs a deterministic-first pipeline where automated scanners and DOM probes feed verified ground truth into capability-adaptive AI playbooks, closing with a strict Stop-Hook re-verification gate.

```mermaid
flowchart LR
  Repo["Target Codebase"] --> P0["Phase 0: Zero-Dep Preflight CLI + Native Gates"]
  P0 --> Router["Stack Archetype Router (Progressive Disclosure)"]
  Router --> Crew["Parallel Read-Only Audit Crew (Arch | Security | UI/AI | Challenger)"]
  Router --> Probe["Phase 5: Headless CDP DOM & Runtime Probe"]
  Crew --> Scorer["Deterministic 5-Pillar Rubric Scorer"]
  Probe --> Scorer
  Scorer --> Report["P0-P3 Evidence Report + Coverage Ledger + SARIF 2.1.0"]
  Report --> Waves["Surgical Waves 1-4 + Stop-Hook Re-Verification"]
```

---

## Deterministic Code vs AI Agent Reasoning

ProdSeal never asks an LLM to guess metrics that code can compute deterministically, and never pretends regexes can replace architectural security reasoning.

| Audit Dimension | Deterministic Engine (`preflight-scan`, `dom-audit-probe`, `score-audit`, Native CI) | AI Agent Semantic Audit (`SKILL.md` + Progressive Domain Playbooks) |
| :--- | :--- | :--- |
| **Secrets & `.gitignore`** | 30+ provider & hex-key patterns with **pre-bucket line redaction** (`[REDACTED:<rule>]`), regex/constant/test-fixture triage, `.gitignore` matcher, `.env.example` verification | Traces secret blast radius, client-bundle exposure (`NEXT_PUBLIC_*` / `VITE_*`), and rotation plan |
| **Build, Types, Lint & Anti-Gaming** | Exact exit codes for `tsc`/`pyright`/`cargo`/`go`/`dotnet`; flags `.skip`, `@ts-ignore`, `eslint-disable`, `ignoreBuildErrors`, mutating `lint --fix`, empty `catch {}` | Diagnoses root type/test mismatches and fixes implementation without weakening assertions |
| **UI Overflow, Contrast & Signals** | Headless CDP DOM probe measures exact `getBoundingClientRect()` overflow (`320px → 1920px`), WCAG 2.2 AA luminance, `<44px` targets, occlusion (`2.4.11`), `ariaHiddenFocusable`, `nonSemanticClickables`, mixed-content/SRI/autocomplete `securitySignals`, LCP/CLS | Repairs responsive flex/grid `min-w-0` hierarchies, HTTP-200 soft-error handling, sign-out cache/timer races, and Loading/Empty/Error states |
| **Security, Authz & Ledger Invariants** | 96 static rules flag XSS, shell exec, JWT `alg:none`/confusion, XXE, SSTI, NoSQLi, deserialization, CORS reflection, ledger/slippage traps, unpinned Actions, `:latest` Dockerfiles, public IaC | Executes 100% Entrypoint Inventory, 10-variant BOLA/IDOR & 7-path ATO sweeps, `A -> B -> C` chain escalation, 10 Universal Ledger Invariants, and Skeptic Refute Pass |
| **AI Agents, MCP & CLI** | Flags unbounded tool loops, stdout JSON pollution, missing CLI flags/exit codes, oversized binary assets | Reviews indirect prompt-injection kill chains, `FROZEN_PATHS` self-edit bounds, MCP schema auth, stream cancellation, and WebGL/native disposal |
| **Scoring & Release Verdict** | Deterministic `0-100` 5-pillar formula (`triagedSafe` requires verified rationale `>= 8` chars); any `P0` or red gate caps verdict at `BLOCKED` (`<= 69`) | Deduplicates `path:line` findings, logs Coverage Ledger, sequences Waves 1-4, and enforces the Stop Hook |

---

## Domain Playbooks & Standards Mapping

Playbooks load **progressively** based on the stack archetypes detected during Phase 0, keeping agent context windows small and relevant.

| Playbook | Target Stacks | Mapped Industry Standards |
| :--- | :--- | :--- |
| **[`ui-ux-and-web.md`](./skills/prodseal/references/ui-ux-and-web.md)** | Next.js, React, Vue, Svelte, Astro, Tailwind v4, Design Systems, Marketing & SaaS Web | **WCAG 2.2 AA** (`1.4.3`, `1.4.11`, `2.4.7`, `2.4.11`, `2.5.8`, `3.1.1`, `4.1.2`), **Core Web Vitals** (`LCP`, `CLS`, `INP`), `320px → 1920px` overflow, HTTP-200 soft errors & cache races, SRI/`postMessage`, SEO/OG/JSON-LD |
| **[`backend-data-commerce.md`](./skills/prodseal/references/backend-data-commerce.md)** | REST/tRPC/GraphQL APIs, Server Actions, PostgreSQL/Prisma/Drizzle/Firestore, Stripe/Adyen/PayPal/Paddle/Midtrans/Xendit | **OWASP Top 10:2021** (`A01`-`A10`), 10-variant BOLA/IDOR & 7-path ATO, JWT/OAuth/WS CSWSH, IP-pinned SSRF, minor-unit/Decimal money math, idempotency, raw-body HMAC webhooks, RLS & N+1 |
| **[`ai-agents-cli-native.md`](./skills/prodseal/references/ai-agents-cli-native.md)** | LLM Apps, Multi-Agent Systems, MCP Servers, Node/Go/Rust/Python CLIs, SDKs, Electron/Tauri, Mobile (Android/iOS), R3F/WebGL | **OWASP LLM Top 10:2025**, indirect prompt-injection & `FROZEN_PATHS`, bounded `maxSteps`/cost breakers, MCP auth/bounds, CLI ergonomics, GPU disposal, screen/voice-agent & native hardening |
| **[`infra-ci-supply-chain.md`](./skills/prodseal/references/infra-ci-supply-chain.md)** | GitHub Actions, Dockerfiles, Terraform/IaC, Lockfiles, GraphQL Gateways, Reverse Proxies, Observability | GitHub Actions SHA pinning & `${{ }}` safety, non-root pinned container digests, least-privilege IaC, lockfile provenance, SSR standalone & proxy interlocks, request smuggling & cache poisoning |
| **[`security-chains-and-ledger-invariants.md`](./skills/prodseal/references/security-chains-and-ledger-invariants.md)** | EVM (`.sol`/`.vy`), Rust/Account VMs (Anchor/CosmWasm/NEAR), Move (`.move`), Web3 UIs/RPCs, Financial Engines & Multi-Party Auth | **10 Universal Ledger Invariants** (conservation, directional rounding, oracle gates, domain-separated nonces, reentrancy/solvency, flash-loan & slippage safety), **`A -> B -> C` Attack-Chain Matrix**, Autonomous Agent Defense |

---

## GitHub Actions, SARIF & Baseline Ratcheting

### 1. Native SARIF 2.1.0 Code Scanning in GitHub Actions

Drop `.github/workflows/prodseal.yml` into any repository to surface findings directly in the **GitHub Security → Code Scanning** tab and PR Step Summary:

```yaml
name: ProdSeal Readiness Gate

on:
  pull_request:
  push:
    branches: [main]

permissions:
  contents: read
  security-events: write

jobs:
  prodseal:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4

      - name: Run ProdSeal Preflight Scan
        id: prodseal
        uses: 0xheycat/prodseal@v1
        with:
          path: "."
          fail-on: "p0"
          sarif-file: "prodseal.sarif"
          summary: "true"

      - name: Upload SARIF to GitHub Code Scanning
        if: always()
        uses: github/codeql-action/upload-sarif@v3
        with:
          sarif_file: ${{ steps.prodseal.outputs.sarif-file }}
```

Or run a single-pass multi-output scan directly in any CI provider (GitLab CI, Buildkite, CircleCI, Jenkins):

```bash
npx --yes prodseal scan . --format json --sarif-out prodseal-results.sarif --markdown-out prodseal-summary.md --fail-on p0 > prodseal-scan.json
```

### 2. Zero-Regression Baseline Ratcheting (Legacy Monorepos)

Adopting strict gates on a large existing repository does not require fixing every historical finding on day one. Snapshot your current fingerprint baseline and fail CI only on **newly introduced** regressions:

```bash
# 1. Capture a sanitized fingerprint baseline once (commit .prodseal-baseline.json)
npx prodseal scan . --save-baseline .prodseal-baseline.json

# 2. In CI, block PRs that introduce new findings while tracking resolved debt
npx prodseal scan . --compare-baseline .prodseal-baseline.json --fail-on p0
```

### 3. Audited Inline Suppressions

When a specific line is an intentional, reviewed exception, suppress only that exact rule with a mandatory rationale. ProdSeal records and surfaces every active suppression in the audit report so nothing hides silently:

```js
// prodseal-ignore-next-line SINK-003 -- HTML is pre-sanitized by DOMPurify strict profile
container.innerHTML = sanitizedMarkup;
```

---

## CLI Reference

| Command | Purpose | Key Flags |
| :--- | :--- | :--- |
| `npx prodseal scan [dir]` | Run deterministic static preflight scan | `--format text\|json\|markdown\|sarif`, `--sarif-out <file>`, `--markdown-out <file>`, `--json-out <file>`, `--fail-on p0\|p1\|p2\|any\|<bucket>`, `--ignore <glob>`, `--no-limit`, `--save-baseline <file>`, `--compare-baseline <file>` |
| `npx prodseal dom-audit <url>` | Run headless CDP DOM metrology probe (`alias: dom-probe`) | `--viewport mobile\|tablet\|laptop\|desktop\|both\|all\|WxH,...`, `--format text\|json` |
| `npx prodseal score` | Compute deterministic 5-pillar `0-100` score & verdict | `--scan <scan.json>`, `--gates <gates.json>`, `--format text\|json\|markdown` |
| `npx prodseal init` | Auto-detect and install skill/adapters for active AI agents | `--target <list\|all>`, `--global`, `--rules-only`, `--with-instructions`, `--symlink`, `--dry-run`, `--yes` |
| `npx prodseal update` | Refresh installed skills, rule adapters, and existing marker blocks | `--target <list\|all>`, `--global`, `--symlink`, `--dry-run`, `--yes`, `--format text\|json` |
| `npx prodseal doctor` | Verify installed skills, adapters, drift, and runtime prerequisites | `--target <list\|all>`, `--global`, `--check-drift`, `--format text\|json` |
| `npx prodseal uninstall` | Cleanly remove ProdSeal adapters and marker blocks | `--target <list\|all>`, `--global`, `--dry-run` |

---

## Contributing, Security & License

- **Contributing:** Read [CONTRIBUTING.md](./CONTRIBUTING.md) and [AGENTS.md](./AGENTS.md). All contributions preserve zero runtime npm dependencies, single-source edits under `skills/prodseal/`, fixture-backed `node --test` coverage, and a clean `node bin/cli.mjs scan . --fail-on any` self-check.
- **Security Policy:** See [SECURITY.md](./SECURITY.md) for private vulnerability reporting and our **Redaction-First Security Invariant** (any bug capable of emitting an unredacted secret snippet is treated as a `P0` vulnerability).
- **Code of Conduct:** Governed by the [Contributor Covenant](./CODE_OF_CONDUCT.md).
- **License:** Released under the [MIT License](./LICENSE), Copyright (c) 2026 `0xheycat` and contributors.
