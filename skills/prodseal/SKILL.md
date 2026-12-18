---
name: prodseal
description: "Deep cross-codebase security and production-readiness auditing for Web/SaaS, Commerce, APIs, Databases, Financial/Web3 Ledgers (EVM, Rust/Account-VMs, Move), AI Agents/MCP, CLI/SDK, Desktop/Mobile, 3D/WebGL, and Infra/CI. Runs a zero-dependency preflight scanner (96 rules, redacted secrets, security sinks, placeholders, CSS traps, single-pass SARIF/JSON/Markdown), a deterministic 5-pillar 0-100 scorer with triagedSafe lead triage, and a live DOM/security probe. Enforces crown-jewel and entrypoint inventory, invariant and BOLA/ATO sweeps, A->B->C chain synthesis, Control-Test grounding (banning speculative P0/P1 claims), an Adversarial Challenger refute pass, and P0-P3 remediation mapped to OWASP Top 10, LLM Top 10, WCAG 2.2 AA, and Core Web Vitals. Use for pre-launch ship checks, smart-contract/ledger audits, API/agent security hardening, UX/a11y/overflow fixes, dead-code cleanup, or driving CI gates green."
license: MIT
metadata:
  author: 0xheycat
  homepage: https://github.com/0xheycat/prodseal
---

# prodseal — Production Seal for Any Codebase

An evidence-led audit and hardening workflow that brings **any repository** (Web/SaaS, Commerce, Backend/API, Database, Financial/Web3 Ledgers, AI Agent/MCP, CLI/SDK, Desktop/Mobile, 3D/WebGL, Infrastructure/CI) to verified production grade. Deterministic code finds and scores; you (the agent) verify, reason, prioritize, and fix.

## 0. Resolve `<SKILL_DIR>` First (Portable, No Machine Paths)

Your shell's working directory is the **target repository**, not this skill folder. Define:

- `<SKILL_DIR>` = the directory containing the `SKILL.md` you just loaded (e.g. `./.agents/skills/prodseal`, `./.claude/skills/prodseal`, `${CLAUDE_PLUGIN_ROOT}/skills/prodseal` in Claude Code plugins, or `skills/prodseal` inside this repo).
- `<TARGET>` = the repository being audited (usually `.`).

Run companions by quoted forward-slash path — this works identically in PowerShell, cmd, bash, and zsh:

```bash
node "<SKILL_DIR>/scripts/preflight-scan.mjs" "."
```

**Zero-install fallback** (when the skill folder is not on disk, e.g. adapters, rules-only installs, CI):

```bash
npx --yes prodseal scan .
```

Requires Node.js `>= 20`. Zero runtime dependencies. Never invent an absolute user-profile path.

## 1. Proof Gates (Non-Negotiable)

| # | Gate | Rule |
| :-: | :--- | :--- |
| 1 | **Grounding & Control-Test** | Read real manifests/lockfiles (`package.json`, `pyproject.toml`, `Cargo.toml`, `go.mod`, `build.gradle*`, `*.csproj`, `Package.swift`, `Gemfile`, `composer.json`, contract configs) and docs for installed versions. Every finding cites `path/to/file.ext#L10-L25`, a symbol, or exact tool output. Scanner hits are **leads**, not findings, until you read the line. **Ban speculative `"could/might/possibly"` in P0/P1 findings:** require a deterministic trace (`Actor -> Input/Sequence -> file:line -> Concrete Impact`) AND a **Control-Test** against intended design (retract by-design behavior; log verified non-exploitable scanner leads via `triagedSafe` in `gates.json`). |
| 2 | **Plan Review** | Before fixing, present the P0–P3 findings and the 4-wave plan. Breaking API/DB schema changes, data migrations, deleting modules, or rotating credentials require explicit user confirmation. |
| 3 | **Stop Hook: No `done` While Red** | You may not claim "done", "fixed", or "ship ready" while any active gate is red. Never silence failures with `.skip`, `@ts-ignore`, `eslint-disable`, `ignoreBuildErrors`, `# type: ignore`, deleted tests, or weakened assertions. |
| 4 | **CI Receipts** | Every gate result is a receipt: exact command, exit code, and counts. A gate without a receipt is `N/A (not run)`, never `Pass`. Re-run all gates after the final edit and report observed output verbatim. |

**Redaction invariant:** never print, paste, commit, or log a secret value. Refer to secrets as `[REDACTED:<rule-id>]` with `file:line` only.

## 2. Capability-Adaptive Execution

Detect what your host can do and pick the matching column. Every path produces the same report.

| Host | Run scanner | Parallel fan-out (25+ files) | Live DOM / runtime probe |
| :--- | :--- | :--- | :--- |
| **Antigravity** | `node "<SKILL_DIR>/scripts/preflight-scan.mjs" "."` | Read-only research subagents or a workflow, one per audit role | Browser subagent or Chrome DevTools MCP injecting `scripts/dom-audit-probe.js`; else `npx prodseal dom-audit <url>` |
| **Claude Code** | Same (`${CLAUDE_PLUGIN_ROOT}/skills/prodseal` in plugins) | Parallel `Task`/Explore subagents | Playwright or Chrome DevTools MCP; else `npx prodseal dom-audit <url>` |
| **Claude.ai** (Skills / Projects) | Analysis sandbox on an uploaded repo zip, or user-pasted `npx prodseal scan . --format json` | Single context, sequential Passes 1→4 | Static CSS/JSX layout-trap review; ask user for probe JSON |
| **OpenAI Codex CLI** | Shell `node ...` or `npx prodseal scan .` | Sub-tasks if available; else sequential | `npx prodseal dom-audit <url>` |
| **ChatGPT** (Projects / GPTs) | Code Interpreter on uploaded zip, or user-pasted scan JSON | Single context, sequential | Static review; ask user for `dom-audit --format json` output |
| **Cursor** | Agent terminal | Background agents if enabled; else sequential | Browser tool/MCP if present; else `npx prodseal dom-audit <url>` |
| **GitHub Copilot** (Agent mode / Coding agent) | Agent terminal | Sequential | `npx prodseal dom-audit <url>` or Playwright MCP |
| **Gemini CLI** | `run_shell_command` with `node ...` | Sequential or sub-agents if configured | `npx prodseal dom-audit <url>` or Chrome DevTools MCP |
| **Windsurf / Cline / Roo Code / OpenCode** | Integrated terminal | Roo/OpenCode sub-tasks if available; else sequential | Browser tool/MCP if present; else `npx prodseal dom-audit <url>` |
| **CI** (GitHub Actions) | `npx prodseal scan . --format sarif --fail-on p0` or `uses: 0xheycat/prodseal@v1` | N/A | `npx prodseal dom-audit <preview-url> --format json` |

**Fan-out crew (4 read-only roles + Lead; run sequentially in one context if subagents are unavailable):**
1. **Architecture, Dead-Code & Copy Auditor** — Phases 1–2.
2. **Security, Authz, Data & Ledger Auditor** — Phase 3 + backend/ledger/AI/CLI/infra playbooks.
3. **UI/UX, State-Race & Accessibility Auditor** — UI playbook (only if the project renders UI).
4. **Adversarial Challenger (Skeptic Refute Pass)** — attacks *"looks safe"* claims on Crown Jewels and challenges candidate P0/P1s against upstream guards, types, and DB/on-chain constraints before scoring.
5. **Lead (you)** — Phase 0 gates, Phase 5 runtime probes, deduplication, re-reading every cited line, `triagedSafe` validation, scoring, report, fixes.

Subagents stay **read-only**; only the lead edits files.

## 3. Phase 0 — Detect, Scan & Baseline

1. **Preflight scan** (read-only):
   ```bash
   node "<SKILL_DIR>/scripts/preflight-scan.mjs" "." --format json > "<TMP>/prodseal-scan.json"
   ```
   - `<TMP>` = OS temp dir (`$TMPDIR` / `/tmp` on POSIX, `$env:TEMP` on Windows). Keep audit artifacts **out of the target repo**.
   - Formats & single-pass outputs: `--format text|json|markdown|sarif`, plus `--sarif-out <path>`, `--markdown-out <path>`, and `--json-out <path>` in one scan pass. CI gating: `--fail-on p0|p1|p2|any|<bucket>`. Excludes: `--ignore "<glob>"`. Full output: `--no-limit`.
   - Regression ratchet: `--save-baseline "<TMP>/prodseal-baseline.json"` now, `--compare-baseline "<TMP>/prodseal-baseline.json"` later (fingerprints → `added` / `resolved` / `unchanged`).
   - Audited suppression: `// prodseal-ignore-next-line <rule-id> -- <reason>` (reason required). Every suppression is listed in the report; never add one to pass a gate.
2. **Classify archetype(s)** from the scan's detected stack and load **only** matching playbooks (progressive disclosure):

   | Detected | Load |
   | :--- | :--- |
   | Web, SaaS, storefront, dashboard, hybrid webview UI | [references/ui-ux-and-web.md](./references/ui-ux-and-web.md) |
   | HTTP/RPC/GraphQL APIs, Server Actions, serverless, DB, auth, payments, orders | [references/backend-data-commerce.md](./references/backend-data-commerce.md) |
   | Web3/smart contracts (`.sol`, `.vy`, `.rs`, `.move`), cryptographic/fiat ledgers, multi-party auth/ATO, high-value payment engines | [references/security-chains-and-ledger-invariants.md](./references/security-chains-and-ledger-invariants.md) |
   | AI agents, LLM calls, MCP servers, CLI/SDK, 3D/WebGL, Electron/Tauri, Android/iOS | [references/ai-agents-cli-native.md](./references/ai-agents-cli-native.md) |
   | GitHub Actions, Dockerfiles, Terraform/IaC, Kubernetes, lockfiles, GraphQL gateways, secrets/observability | [references/infra-ci-supply-chain.md](./references/infra-ci-supply-chain.md) |


3. **Native toolchain receipts** (use the repo's own scripts first; record exit codes and counts):
   - **Full monorepo test discovery:** compare the executed test count against `testInventory.totalTestFiles` from `preflight-scan.mjs`. Never trust `package.json` default globs that silently skip `*.test.mjs`, `*.test.ts`, or sub-package `*.csproj` tests; run 100% of discovered suites and triage regressions vs refactored contract-test drift in the same wave.
   - **Read-only lint gate:** verify `lint` scripts never pass `--fix` or `--write` (keep auto-fixing in `lint:fix`).

   | Ecosystem | Lint / Format | Typecheck / Build | Tests | Dependency audit |
   | :--- | :--- | :--- | :--- | :--- |
   | JS/TS | `eslint` / `biome` / `prettier --check` | `tsc --noEmit`, `npm run build` | `vitest run` / `jest` / `node --test` | `npm audit --omit=dev` |
   | Python | `ruff check` | `pyright` / `mypy` | `pytest` | `pip-audit` |
   | Go | `golangci-lint run` | `go build ./...`, `go vet ./...` | `go test ./...` | `govulncheck ./...` |
   | Rust | `cargo clippy -- -D warnings` | `cargo check` | `cargo test` | `cargo audit` |
   | Java/Kotlin | `./gradlew lint` / `ktlint` | `./gradlew build` / `mvn -q verify` | `./gradlew test` | OWASP dependency-check |
   | .NET | `dotnet format --verify-no-changes` | `dotnet build -warnaserror` | `dotnet test` | `dotnet list package --vulnerable` |
   | Swift | `swiftlint` | `swift build` / `xcodebuild` | `swift test` | review `Package.resolved` |
   | Ruby / PHP | `rubocop` / `phpcs`, `phpstan` | — | `rspec` / `phpunit` | `bundle audit` / `composer audit` |

## 4. Phases 1–4 — Anti-Shallow Cross-Codebase Audit Protocol

**Step 0 — Crown-Jewel, Trust-Boundary & Entrypoint Inventory (mandatory before sweeps):**
- Map **Crown Jewels** (treasuries/ledgers, payment/order state, credentials/keys, tenant PII, admin/IPC actions, AI tool executors) and **Trust Boundaries** (`Unauth -> Auth -> Cross-Tenant -> Webhook/Cron/Worker -> Admin/IPC/Signer`).
- Inventory **100% of mutating and private-read/export entrypoints** (HTTP/RPC/GraphQL queries & mutations/Server Actions/workers/CLI/contract externals — covering BOLA/IDOR reads as well as writes) and **3–5 core domain invariants** (`aggregate == sum(rows)`, directional rounding, legal state-machine transitions, derived-state sync across all alternative entrypoints). **Never stop at files with scanner hits**—scanner-clean routes routinely hide P0 logic/authz flaws.

**Phase 1 — Architecture, Duplication, Dead Code & Dependencies (all projects)**
- Duplicated validators, API clients, formatters (currency/date/slug), DTOs/types, config blocks; near-identical UI/CLI handlers.
- **Cross-Layer Contract Parity:** Verify `Client Type/Form <-> API DTO/Validator <-> Service/ORM <-> DB Schema/Migration` alignment (enum values, nullability, minor-unit vs float types, defaults, Zod `.partial()` updates) so silent coercion or dropped fields never ship.
- Dead code & orphans: unused exports/files/routes/deps (`npx knip`, `vulture`), `*.bak`/`*-old.*`/`Copy of *`, unused media, duplicate settings cards (enforce 1:1 canonical setting controls).
- Boundaries: circular imports, god files (> 500–800 LOC), empty/swallowed catches, unignored `uploads/`.

**Phase 2 — Developer Copy, Placeholders & AI Slop (all projects)**
Verify every scanner hit and user-facing string (UI, CLI stdout/stderr, API errors, metadata, docs):
- Placeholders/starter copy: lorem ipsum, "coming soon", mock data, TODO/FIXME/HACK, framework starter titles, default READMEs.
- Debug/env leaks: stray `console.log`, `debugger`, `alert(`, `print()`/`pdb`, `dbg!()`, dev URLs, dummy phones (`+1-555-01xx`), `example.com`.
- Technical/brand leaks: `[object Object]`, `undefined`/`NaN`, raw stack/ORM errors, mixed languages per surface, leftover template brand/license metadata.

**Phase 3 — Security, Sibling Sweeps & `A -> B -> C` Chain Synthesis (all projects)**
- **Secrets:** zero secrets in source, history, or client prefixes (`NEXT_PUBLIC_*`, `VITE_*`, `EXPO_PUBLIC_*`, `PUBLIC_*`, `REACT_APP_*`); `.env*` gitignored; `.env.example` placeholders only. Leaked live keys are P0 (rotate, don't just delete). Triage scanner leads to separate regex validators and synthetic test fixtures (`triagedSafe`) from real credentials.
- **Single-Class Sibling Sweep:** Sweep one bug class at a time across sibling HTTP methods (`GET`/`PUT`/`PATCH`/`DELETE`), `/v1` legacy routes, batch/export routes, and shared quota/auth checks.
- **`A -> B -> C` Chain Synthesis:** Compose P2/P3 primitives and weak misconfigs (open redirect, unkeyed headers, public CORS/cache leaks, ID leaks, untrusted text) into proven `P0/P1` multi-step exploit chains before grading severity (see [references/security-chains-and-ledger-invariants.md](./references/security-chains-and-ledger-invariants.md)).
- **Anti-Noise Calibration, `ALWAYS REJECTED` & Zero Overguarding:** Standalone unchained missing headers, GraphQL introspection alone, public wildcard CORS without credentials, open redirect alone, or self-XSS are max P2/P3 hygiene (never P0/P1). **`ALWAYS REJECTED`:** retract (or log via `triagedSafe` / cap at P2/P3) by-design public/local-CLI behavior, theoretical DoS on fixed configs, checks guaranteed by DB `UNIQUE`/transaction constraints, regex/test-fixture hits, and unchained header/introspection/public-CORS/open-redirect/self-XSS noise. Apply minimal fixes at the canonical trust boundary rather than duplicating checks inside trusted internal helpers.
- **Resilience:** explicit timeouts, bounded retries + backoff, cancellation, graceful shutdown, idempotency on destructive/financial mutations.

**Phase 4 — Domain playbooks & Adversarial Challenger:** execute active playbooks mapped to OWASP Top 10, OWASP LLM Top 10:2025, WCAG 2.2 AA, Core Web Vitals, and stack-agnostic ledger invariants; run the Challenger refute pass before scoring.

**Severity** *(P0/P1 require deterministic trace + Control-Test; zero speculative `"could/might/possibly"`)*:
- **P0 — Release blocker:** red build/tests/types, leaked live secret, authz/IDOR bypass, ATO/ledger insolvency, client-trusted price, unsigned webhook, data corruption, crash/infinite loop/unbounded LLM spend, CTA-occluding overflow, raw stack traces/placeholders in prod.
- **P1 — High:** N+1/unindexed hot queries, missing timeouts/idempotency/rate limits, WCAG 2.2 AA failures, missing UX states/async race guards, CWV regressions, unpinned CI actions, weak CSP / wildcard `postMessage` / mass assignment.
- **P2 — Medium:** duplication, dead code, token/typography drift, missing structured logs/CLI flags/SEO, unchained low-risk headers.
- **P3 — Polish:** micro-interactions, spacing rhythm, copy sharpening, doc cleanup.

## 5. Phase 5 — Live Runtime Verification

Never stop at static reading when the target can run.

**Web / hybrid UI**
1. Start the dev or preview server as a background task you own; note its port.
2. Probe mobile `375x812` and desktop `1440x900`:
   ```bash
   npx prodseal dom-audit http://127.0.0.1:<port> --viewport both --format json
   ```
   Or inject [scripts/dom-audit-probe.js](./scripts/dom-audit-probe.js) via browser tool / DevTools MCP. It checks overflow culprits, contrast (`1.4.3`/`1.4.11`), sticky occlusion (`2.4.11`), targets (`2.5.8`), `< 16px` mobile inputs, `ariaHiddenFocusable`, `nonSemanticClickables`, `securitySignals` (mixed content, external scripts missing SRI, password `autocomplete`), LCP/CLS, and SEO/OG.
3. Exercise core flows, every theme, modals/drawers, 404 route, and empty/invalid form submits: visible validation, double-submit lock, zero console/4xx/5xx errors.

**API / MCP / Ledger:** boot the compiled production build (`node dist/main.js` / healthcheck) to test DI/schema startup, healthcheck, unauthenticated `401/403`, malformed `400/422`, happy path, and rate limits.
**CLI / SDK:** `--help`, `--version`, non-zero error exit, stdout/stderr separation, `npm pack --dry-run`.
**AI / agent:** run evals or mocked tool-loop smoke tests proving bounded termination and variance consistency.

**Cross-OS dev-server cleanup — kill only the PID listening on your port (never `pkill`/`taskkill` all `node`):**

```powershell
# Windows PowerShell
$port = 3000; Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue | Select-Object -ExpandProperty OwningProcess -Unique | ForEach-Object { Stop-Process -Id $_ }
```

```bash
# macOS / Linux
port=3000; pids=$(lsof -ti "tcp:$port" -sTCP:LISTEN); [ -n "$pids" ] && kill $pids
```

## 6. Deterministic Scoring (No LLM Guesswork)

Write external gate receipts (and verified non-exploitable scanner leads under `triagedSafe`: `[{ fingerprint, rule, location, reason }]`, requiring `reason >= 8` chars) to `<TMP>/prodseal-gates.json`, then:

```bash
node "<SKILL_DIR>/scripts/score-audit.mjs" --scan "<TMP>/prodseal-scan.json" --gates "<TMP>/prodseal-gates.json"
# or: npx prodseal score --scan "<TMP>/prodseal-scan.json" --gates "<TMP>/prodseal-gates.json"
```

| Pillar | Points |
| :--- | :-: |
| Build, Types, Tests & Anti-Gaming | 20 |
| Architecture, Duplication & Dead Code | 15 |
| Copy, Placeholders, Slop & Brand Hygiene | 15 |
| Security, Secrets, Data & Reliability | 25 |
| Domain Excellence (active playbooks) | 25 |

Verified non-triaged findings deduct per pillar (P0 −15, P1 −5, P2 −2, P3 −0.5 capped at −3 per pillar; floor 0). Verdict invariants:
- **`BLOCKED`** — any P0, any red build/typecheck/test gate, or a live secret. Score capped at `69`.
- **`NEEDS FIXES`** — no P0, but any P1, any failing non-critical gate (`lint`/`deps`/`runtime`), or score `< 85`.
- **`SHIP READY`** — zero P0, zero P1, all active gates green, score `>= 85`.

Report the calculator's verdict and score verbatim. You may add manually verified findings or `triagedSafe` rationales; you may never override its output.

## 7. Report & Fixing Mode

**Report:** follow [templates/audit-report-template.md](./templates/audit-report-template.md). Use **repo-relative links** (`src/app/page.tsx#L10-L25`). Include verdict/score, pillar table, **Audit Coverage & Negative-Space Ledger** (`Entrypoints Audited X/Y`, `Triaged-Safe Leads`, `Challenger Refutes/Downgrades`, `Untouched Surfaces`), CI Receipts, P0→P3 findings (trace + Control-Test on P0/P1), suppressions list, and 4-wave plan. Save to artifacts/`<TMP>`; write into the repo only if asked.

**Fixing mode** (when asked to audit *and* fix):
1. Pass the **Plan Review** gate.
2. Execute surgical waves at canonical trust boundaries, re-running affected gates after each:
   - **Wave 1** — P0 blockers: secrets, authz, ledger/money integrity, red gates.
   - **Wave 2** — architecture, duplication, dead code, copy and slop cleanup.
   - **Wave 3** — domain hardening: UI overflow/UX/a11y, API resilience, agent bounds, CLI ergonomics, CI/infra.
   - **Wave 4** — performance, metadata/packaging, final verification.
3. **Stop Hook:** re-run scanner, lint, typecheck, tests, build, dependency audit, and runtime probe; re-score; report before → after metrics and remaining external actions (key rotation, DNS, hosting, store review).

