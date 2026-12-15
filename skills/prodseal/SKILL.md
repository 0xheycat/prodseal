---
name: prodseal
description: "Deterministic production-readiness audit and hardening for any codebase: Web/SaaS, Online Stores and e-commerce, Backend APIs and serverless, Databases, AI Agents/LLM/MCP servers, CLI/SDK libraries, Desktop/Mobile (Electron, Tauri, Android, iOS), 3D/WebGL/R3F, and Infrastructure/CI (GitHub Actions, Docker, Terraform). Runs a zero-dependency preflight scanner (redacted secrets, gate bypasses, security sinks, placeholders, AI slop, CSS overflow traps) with SARIF output, a deterministic 5-pillar 0-100 score, and P0-P3 evidence reports mapped to OWASP Top 10, OWASP LLM Top 10, WCAG 2.2 AA and Core Web Vitals. Use when asked for a production readiness audit, pre-launch or ship check, codebase health review, security hardening, responsive overflow or accessibility review, dead-code or duplication cleanup, placeholder or AI-slop cleanup, CI receipts, or to audit and fix a repo until every gate is green."
license: MIT
metadata:
  author: 0xheycat
  homepage: https://github.com/0xheycat/prodseal
---

# prodseal — Production Seal for Any Codebase

An evidence-led audit and hardening workflow that brings **any repository** (Web/SaaS, Commerce, Backend/API, Database, AI Agent/MCP, CLI/SDK, Desktop/Mobile, 3D/WebGL, Infrastructure/CI) to verified production grade. Deterministic code finds and scores; you (the agent) verify, reason, prioritize, and fix.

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
| 1 | **Grounding** | Read real manifests/lockfiles (`package.json`, `pyproject.toml`, `Cargo.toml`, `go.mod`, `build.gradle*`, `*.csproj`, `Package.swift`, `Gemfile`, `composer.json`) and official docs for the installed versions. Every finding cites `path/to/file.ext#L10-L25`, a symbol, or exact tool output. Scanner hits are **leads**, not findings, until you read the line. |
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
| **Claude.ai** (Skills / Projects) | Analysis sandbox on an uploaded repo zip, or user-pasted `npx prodseal scan . --format json` | Single context, sequential Phases 1→5 | Static CSS/JSX layout-trap review; ask user for probe JSON |
| **OpenAI Codex CLI** | Shell `node ...` or `npx prodseal scan .` | Sub-tasks if available; else sequential | `npx prodseal dom-audit <url>` |
| **ChatGPT** (Projects / GPTs) | Code Interpreter on uploaded zip, or user-pasted scan JSON | Single context, sequential | Static review; ask user for `dom-audit --format json` output |
| **Cursor** | Agent terminal | Background agents if enabled; else sequential | Browser tool/MCP if present; else `npx prodseal dom-audit <url>` |
| **GitHub Copilot** (Agent mode / Coding agent) | Agent terminal | Sequential | `npx prodseal dom-audit <url>` or Playwright MCP |
| **Gemini CLI** | `run_shell_command` with `node ...` | Sequential or sub-agents if configured | `npx prodseal dom-audit <url>` or Chrome DevTools MCP |
| **Windsurf / Cline / Roo Code / OpenCode** | Integrated terminal | Roo/OpenCode sub-tasks if available; else sequential | Browser tool/MCP if present; else `npx prodseal dom-audit <url>` |
| **CI** (GitHub Actions) | `npx prodseal scan . --format sarif --fail-on p0` or `uses: 0xheycat/prodseal@v1` | N/A | `npx prodseal dom-audit <preview-url> --format json` |

**Fan-out roles** (when subagents exist; otherwise run them as sequential passes in one context):
1. **Architecture & Copy Auditor** — Phases 1–2.
2. **Security, Data & Domain Auditor** — Phase 3 + backend/AI/CLI/infra playbooks.
3. **UI/UX & A11y Auditor** — UI playbook (only if the project renders UI).
4. **Lead (you)** — Phase 0 gates, Phase 5 runtime probes, deduplication, re-reading every cited line, scoring, report, fixes.

Subagents stay **read-only**; only the lead edits files.

## 3. Phase 0 — Detect, Scan & Baseline

1. **Preflight scan** (read-only):
   ```bash
   node "<SKILL_DIR>/scripts/preflight-scan.mjs" "." --format json > "<TMP>/prodseal-scan.json"
   ```
   - `<TMP>` = OS temp dir (`$TMPDIR` / `/tmp` on POSIX, `$env:TEMP` on Windows). Keep audit artifacts **out of the target repo**.
   - Formats: `--format text|json|markdown|sarif`. CI gating: `--fail-on p0|p1|p2|any|<bucket>`. Excludes: `--ignore "<glob>"`. Full output: `--no-limit`.
   - Regression ratchet: `--save-baseline "<TMP>/prodseal-baseline.json"` now, `--compare-baseline "<TMP>/prodseal-baseline.json"` later (fingerprints → `added` / `resolved` / `unchanged`).
   - Audited suppression: `// prodseal-ignore-next-line <rule-id> -- <reason>` (reason required). Every suppression is listed in the report; never add one to pass a gate.
2. **Classify archetype(s)** from the scan's detected stack and load **only** matching playbooks (progressive disclosure):

   | Detected | Load |
   | :--- | :--- |
   | Web, SaaS, storefront, dashboard, hybrid webview UI | [references/ui-ux-and-web.md](./references/ui-ux-and-web.md) |
   | HTTP/RPC/GraphQL APIs, Server Actions, serverless, DB, auth, payments, orders | [references/backend-data-commerce.md](./references/backend-data-commerce.md) |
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

## 4. Phases 1–4 — Static Deep Audit

**Phase 1 — Architecture, Duplication, Dead Code & Dependencies (all projects)**
- Duplicated validators, API clients, formatters (currency/date/slug), DTOs/types, config blocks; near-identical UI components or CLI handlers.
- Dead code and orphans: unused exports/files/routes/commands/dependencies (`npx knip` for JS/TS, `vulture` for Python), stale `*.bak` / `*-old.*` / `Copy of *`, unused media, and duplicate settings cards controlling the same field (enforce 1:1 canonical setting controls).
- Boundaries: circular imports, god files (> 500–800 LOC mixing data, domain, presentation), swallowed errors without typed recovery or logging, and unignored runtime `uploads/` directories.

**Phase 2 — Developer Copy, Placeholders & AI Slop (all projects)**
Verify every scanner hit and every user-facing string (UI, CLI stdout/stderr, API errors, metadata, docs):
- Placeholders and starter copy: lorem ipsum, "coming soon", sample/dummy/mock data, foo/bar, TODO/FIXME/HACK, framework starter titles, default favicons and READMEs.
- Debug and environment leaks: stray debug logging, `debugger`, `alert(`, `print()`/`pdb`, `dbg!()`, hardcoded dev hosts/ports, `example.com`, dummy phone numbers (`+1-555-01xx`, `123-456-7890`, `0000000000`).
- Raw technical leaks: `[object Object]`, `undefined`/`NaN` in UI, raw stack/ORM/HTTP errors, internal field names as labels, third-party provider names leaking into white-labeled errors.
- Locale consistency: one language per surface (no accidental mid-sentence language mixing), locale-aware number/date/currency formatting, `lang` attributes that match content. Strip commented-out code and AI narration comments.
- Brand & license provenance: audit `package.json`, `.csproj`, `AppxManifest.xml`, and `/docs` legal/about pages for leftover upstream template names or conflicting `license` fields.

**Phase 3 — Security, Secrets, Reliability & Observability (all projects)**
- Secrets: zero secrets in source, history, or client-exposed env prefixes (`NEXT_PUBLIC_*`, `VITE_*`, `EXPO_PUBLIC_*`, `PUBLIC_*`, `REACT_APP_*`); `.env*` gitignored; `.env.example` holds placeholders only. A leaked live key is P0 and needs rotation, not just deletion. Triage scanner hits to separate PEM validator regexes and synthetic test placeholders from real credentials.
- Trust boundaries: authz and schema validation server-side; audit shell exec, path traversal, SSRF, HTML injection sinks, permissive CORS.
- Resilience: explicit timeouts, bounded retries with backoff, cancellation, graceful shutdown; idempotency on destructive/financial mutations.

**Phase 4 — Domain playbooks:** execute every checklist from the playbooks loaded in Phase 0. Map findings to OWASP Top 10:2021, OWASP LLM Top 10:2025, WCAG 2.2 AA success criteria, and Core Web Vitals where applicable.

**Severity**
- **P0 — Release blocker:** red build/tests/typecheck, leaked live secret, authz bypass/IDOR, client-trusted price, unsigned payment webhook, data corruption, crash/infinite loop/unbounded LLM spend, broken core flow, overflow hiding a primary CTA, raw stack traces or placeholders in production output.
- **P1 — High:** N+1/unindexed hot queries, missing timeouts/idempotency/rate limits, WCAG 2.2 AA failures, missing loading/empty/error states, Core Web Vitals regressions, duplicated business logic, insecure headers/CORS, unpinned CI actions.
- **P2 — Medium:** component/utility duplication, dead code, token/typography drift, missing structured logs, incomplete CLI `--help`/exit codes, missing SEO/OG metadata.
- **P3 — Polish:** micro-interactions, spacing rhythm, copy sharpening, doc cleanup.

## 5. Phase 5 — Live Runtime Verification

Never stop at static reading when the target can run.

**Web / hybrid UI**
1. Start the dev or preview server as a background task you own; note its port.
2. Probe mobile `375x812` and desktop `1440x900`:
   ```bash
   npx prodseal dom-audit http://127.0.0.1:<port> --viewport both --format json
   ```
   Or inject [scripts/dom-audit-probe.js](./scripts/dom-audit-probe.js) via your browser tool / DevTools MCP. It reports root overflow culprits, WCAG contrast (`1.4.3`/`1.4.11`), sticky occlusion (`2.4.11`), touch targets (`2.5.8`), `< 16px` mobile inputs, broken images, missing dimensions, landmarks/labels, LCP/CLS, and SEO/OG tags.
3. Exercise core flows, every active theme, open modals/drawers, the 404 route, and empty/invalid form submissions: visible validation, double-submit lock, zero console errors, zero failed 4xx/5xx requests (use committed HTTP-200 status manifests for optional vendor assets instead of `HEAD` probing missing files).

**API / MCP server:** boot the compiled production server (`node dist/main.js` / healthcheck) to verify DI module wiring and schema initialization, then verify health check, unauthenticated rejection (`401/403`), malformed payload (`400/422`), happy path, and rate-limit response.
**CLI / SDK:** `--help`, `--version`, invalid arg exits non-zero, dry-run, stdout (data) vs stderr (logs) separation, `npm pack --dry-run` contents.
**AI / agent:** run evals or mocked tool-loop smoke tests proving bounded termination and schema-valid output.

**Cross-OS dev-server cleanup — kill only the PID you started or the PID listening on your port:**

```powershell
# Windows PowerShell
$port = 3000
Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue |
  Select-Object -ExpandProperty OwningProcess -Unique |
  ForEach-Object { Stop-Process -Id $_ }
```

```bash
# macOS / Linux
port=3000
pids=$(lsof -ti "tcp:$port" -sTCP:LISTEN)
[ -n "$pids" ] && kill $pids
```

Never run blanket kills (`taskkill /F /IM node.exe`, `pkill node`, `killall node`) — they terminate the user's editor tooling and other agents' servers.

## 6. Deterministic Scoring (No LLM Guesswork)

Write external gate receipts to `<TMP>/prodseal-gates.json`, then:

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

Verified findings deduct from their pillar (P0 −15, P1 −5, P2 −2, P3 −0.5 capped at −3; floor 0). Verdict invariants:
- **`BLOCKED`** — any P0, any red build/typecheck/test gate, or a live secret. Score capped at `69`.
- **`NEEDS FIXES`** — no P0, but any P1 or score `< 85`.
- **`SHIP READY`** — zero P0, zero P1, all active receipts green, score `>= 85`.

Report the calculator's verdict and score verbatim. You may add manually verified findings to the scorer input; you may not override its output.

## 7. Report & Fixing Mode

**Report:** follow [templates/audit-report-template.md](./templates/audit-report-template.md). Use **repo-relative links** (`src/app/page.tsx#L10-L25`) so they render in GitHub, PRs, and SARIF; add absolute IDE links only if the host renders them. Include verdict and score, pillar table, CI Receipts, P0→P3 findings with evidence and drop-in fixes, suppressions list, and the wave plan. Save it where the host keeps artifacts (artifact pane, chat attachment, or `<TMP>`); write into the repo only when the user asks.

**Fixing mode** (when asked to audit *and* fix):
1. Pass the **Plan Review** gate.
2. Execute surgical waves, re-running affected gates after each:
   - **Wave 1** — P0 blockers: secrets, authz, money/data integrity, red gates.
   - **Wave 2** — architecture, duplication, dead code, copy and slop cleanup.
   - **Wave 3** — domain hardening: UI overflow/UX/a11y, API resilience, agent bounds, CLI ergonomics, CI/infra.
   - **Wave 4** — performance, metadata/packaging, final verification.
3. **Stop Hook:** after the last edit, re-run the scanner, lint, typecheck, tests, build, dependency audit, and runtime probe; re-score; report before → after metrics and any remaining external actions (key rotation, DNS, hosting config, store review).
