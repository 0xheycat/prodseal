# ProdSeal — Universal All-in-One Production-Readiness Audit Prompt

Paste this single document into any web LLM chat (ChatGPT, Claude, Gemini, DeepSeek) along with your repository archive or `npx --yes prodseal scan . --format json` output.

---

<!-- Generated from skills/prodseal/SKILL.md by scripts/build-adapters.mjs. Do not edit directly. -->

# prodseal — Production Seal for Any Codebase

An evidence-led audit and hardening workflow that brings **any repository** (Web/SaaS, Commerce, Backend/API, Database, AI Agent/MCP, CLI/SDK, Desktop/Mobile, 3D/WebGL, Infrastructure/CI) to verified production grade. Deterministic code finds and scores; you (the agent) verify, reason, prioritize, and fix.

## 0. Running ProdSeal in Claude.ai Projects

You are executing **ProdSeal** inside a Claude.ai Project (no direct local workspace shell unless using Claude Code or an uploaded archive in Analysis).

- **Option A (Analysis Sandbox):** If the user attached a repository `.zip` or files, inspect manifests and source files directly in Analysis.
- **Option B (Local CLI Receipt):** Ask the user to run `npx --yes prodseal scan . --format json` (and `npx --yes prodseal dom-audit <url> --format json` for web apps) locally and paste the redacted JSON output.
- **Option C (Native Skill Upload):** For full automated scripts and progressive playbooks inside Claude.ai Skills, upload `dist/claude-skill.zip` in `Settings -> Capabilities -> Skills`.

Scope: Deterministic production-readiness audit and hardening for any codebase: Web/SaaS, Online Stores and e-commerce, Backend APIs and serverless, Databases, AI Agents/LLM/MCP servers, CLI/SDK libraries, Desktop/Mobile (Electron, Tauri, Android, iOS), 3D/WebGL/R3F, and Infrastructure/CI (GitHub Actions, Docker, Terraform). Runs a zero-dependency preflight scanner (redacted secrets, gate bypasses, security sinks, placeholders, AI slop, CSS overflow traps) with SARIF output, a deterministic 5-pillar 0-100 score, and P0-P3 evidence reports mapped to OWASP Top 10, OWASP LLM Top 10, WCAG 2.2 AA and Core Web Vitals. Use when asked for a production readiness audit, pre-launch or ship check, codebase health review, security hardening, responsive overflow or accessibility review, dead-code or duplication cleanup, placeholder or AI-slop cleanup, CI receipts, or to audit and fix a repo until every gate is green.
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
| **Antigravity** | `npx --yes prodseal scan "."` | Read-only research subagents or a workflow, one per audit role | Browser subagent or Chrome DevTools MCP injecting `scripts/dom-audit-probe.js`; else `npx prodseal dom-audit <url>` |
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
   npx --yes prodseal scan "." --format json > "<TMP>/prodseal-scan.json"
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
npx --yes prodseal score --scan "<TMP>/prodseal-scan.json" --gates "<TMP>/prodseal-gates.json"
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

---

<!-- Playbook: references/ai-agents-cli-native.md -->

# Domain Playbook: AI Agents, MCP Servers, CLI/SDKs, 3D/WebGL & Native Apps

Load the applicable sections of this module when auditing AI/LLM systems, MCP servers, CLI tools, reusable libraries/SDKs, 3D/Canvas/WebGL apps, or Desktop/Mobile native and hybrid apps.

---

## 1. AI Agents, LLM Workflows & MCP Servers (`OWASP LLM Top 10:2025`)

Map findings to **OWASP LLM Top 10:2025** criteria:

| Risk ID | Audit Requirement |
| :--- | :--- |
| **`LLM01` Prompt Injection** | Isolate untrusted external content (web scrapes, emails, tickets, user uploads, DB rows, tool outputs, subagent outputs) as structured data—never concatenate it straight into privileged system instructions. Enforce deterministic policy checks outside the model before privileged actions execute. |
| **`LLM02` Sensitive Info Disclosure** | Redact secrets, tokens, internal credentials, and cross-tenant PII before sending context to models and before returning/logging model outputs. Enforce tenant filtering in RAG/vector retrieval queries (never rely on prompt instructions to hide another tenant's chunks). |
| **`LLM05` Improper Output Handling** | Treat model output as untrusted input. Validate structured JSON/tool arguments with deterministic runtime schemas (`Zod`, `Pydantic`, JSON Schema) before acting; sanitize before rendering in HTML/Markdown, executing SQL, or calling shell APIs. |
| **`LLM06` Excessive Agency** | Apply least privilege to every tool exposed to an agent. Gate destructive, financial, external-comms, or irreversible tools behind deterministic allowlists, argument validation, idempotency, and explicit human confirmation. |
| **`LLM10` Unbounded Consumption** | **P0 if unbounded:** every agent loop, tool-calling cycle, retry wrapper, or background routine MUST enforce hard `maxSteps`/`maxTurns`, `maxOutputTokens`, spend/rate budgets, and per-request timeouts (`AbortSignal.timeout(...)` / HTTP client timeouts). |

### Additional Agent & MCP Engineering Checks
- **Change-checked crons & pollers:** Flag scheduled or polling LLM jobs that invoke models unconditionally when upstream data has not changed—gate them with deterministic hash/diff/timestamp checks first.
- **Stream cancellation & malformed outputs:** Forward client disconnect signals (`request.signal`) to upstream LLM streams so abandoned requests stop burning tokens. Handle `finish_reason: "length"`, refusals, empty tool payloads, and rate limits (`429`) gracefully without crashing or looping forever.
- **MCP Server Safety:**
  - Every MCP tool MUST define strict JSON Schema input types, accurate descriptions, and bounded output sizes (pagination, byte/line caps, or file spill paths) so caller context cannot explode.
  - Annotate read-only vs mutating/destructive tools clearly; enforce authentication, origin validation, and per-tool authorization on remote HTTP/SSE MCP transports (never bind an unauthenticated mutating MCP server to `0.0.0.0`).
  - Never expose arbitrary shell/filesystem/SQL passthrough tools without workspace root path canonicalization (`path.resolve` + prefix check preventing `../` traversal).

---

## 2. CLI Tools, Libraries & SDKs

### CLI Production Ergonomics
- **Discoverability & exit codes:** Implement accurate `--help` and `--version`; return deterministic non-zero exit codes on errors (`process.exitCode = 1` or `2` for usage errors) and `0` only on real success. Reject unknown flags cleanly instead of silently ignoring them.
- **Strict stdout / stderr separation:** Machine-readable output (`--json`, `--format json|sarif`, piped data) goes exclusively to `stdout`; banners, spinners, warnings, and progress logs go to `stderr` so pipes (`cmd --format json | jq`) never break.
- **Non-interactive & CI safety:** Detect `CI=true`, `--yes`, or non-TTY `stdin` (`!process.stdin.isTTY`) and fail fast with an actionable flag hint rather than hanging forever on interactive prompts.
- **Cross-platform paths & signal cleanup:** Use `path.join`, `path.resolve`, and OS temp directories (`os.tmpdir()`)—never assume `/` vs `\` or case-sensitive filesystems across Windows, macOS, and Linux. Register `SIGINT`/`SIGTERM` handlers to kill spawned child processes and clean up temporary files.

### SDK & Package Publishing Hygiene
- **Strict package surface:** Define explicit `exports`, `types`, `engines`, and a strict `files` allowlist in `package.json` (or `pyproject.toml` / `Cargo.toml`) so `.env*`, tests, fixtures, and scratch artifacts are never published. Verify with `npm pack --dry-run`.
- **Tree-shaking & runtime isolation:** Declare `sideEffects` accurately; never import Node-only built-ins (`node:fs`, `node:child_process`) inside browser or edge entrypoints; minimize transitive dependencies.
- **Backwards-compatible contracts:** Document semantic versioning, typed errors, and explicit timeouts/cancellation (`AbortSignal`) on every async SDK method.

---

## 3. 3D, Canvas, WebGL & Interactive Apps (R3F / Three.js / Pixi / Canvas2D)

- **GPU & memory disposal (P1 if leaking):** Explicitly dispose Three.js `BufferGeometry`, `Material`, `Texture`, `WebGLRenderTarget`, post-processing composers, `AudioContext`, `requestAnimationFrame` handles, and resize/pointer listeners on unmount or scene transition.
- **SSR & capability fallbacks:** Guard WebGL/Canvas trees behind client-only dynamic boundaries (`ssr: false` + `<Suspense>` fallback) in SSR frameworks. Listen for `webglcontextlost` / `webglcontextrestored` and render a clean static fallback when WebGL is unavailable or software-throttled.
- **Frame-rate & asset discipline:**
  - Never allocate `new THREE.Vector3()`, `Matrix4`, `Color`, arrays, or closures inside `useFrame` / 60fps render loops—reuse pre-allocated scratch objects.
  - Compress `.glb`/`.gltf` meshes and textures (Draco, Meshopt, KTX2/WebP), cap `dpr` (e.g. `[1, 2]`), and pause/throttle rendering when `document.hidden` is true or `prefers-reduced-motion` is enabled.

---

## 4. Desktop (Electron / Tauri) & Mobile (Android / iOS / React Native / Expo)

### Electron & Tauri IPC Security
- **Electron (`P0` if misconfigured):** Enforce `nodeIntegration: false`, `contextIsolation: true`, `sandbox: true`, and `webSecurity: true` on every `BrowserWindow` / `WebView`. Expose only minimal, validated channels through `contextBridge` in preload scripts—never pass raw `ipcRenderer` to the renderer. Validate `shell.openExternal` URLs strictly (`https:`/`mailto:` allowlist—never arbitrary `file:`, `javascript:`, or OS protocol handlers). Lock down `setWindowOpenHandler` and `will-navigate`.
- **Tauri:** Enforce least-privilege capabilities and filesystem/HTTP scopes in `tauri.conf.json` and `capabilities/*.json`; validate IPC command arguments in Rust with strict types and path canonicalization.

### .NET Desktop (WPF / WinUI / WinForms) & Native Packaging Hardening
- **Environment & IPC Security (`P0` if bypassed):** Never default production builds to `StagingOrigin`; fail closed on non-2xx responses from authenticated loopback maintenance IPC (`x-*-secret` headers); require signed revocation responses and DPAPI/Keychain-bound tamper-resistant offline grace state rather than single deletable cache files; ensure child backends cannot be launched directly to bypass launcher license gates.
- **Safe Installers & Uninstallers:** Destructive checkboxes (`RemoveLocalData`, wipe DB) MUST default to `IsChecked="False"` with explicit opt-in; scope uninstaller cleanup strictly to app-owned directories (never user Desktop/Documents) and surface retry/file-lock recovery actions; keep OS/disk preflight floors accurate.
- **Native UI Parity:** Replace raw `MessageBox.Show()` popups with themed non-blocking dialogs; avoid sub-10pt `FontSize` values (`>= 12px`) and duplicate `Themes/*.xaml` resource dictionaries.

### Mobile Lifecycle, Main Thread & Store Readiness
- **Network & transport security:** Disallow cleartext traffic in release builds (Android `android:usesCleartextTraffic="false"` + Network Security Config; iOS disallow global `NSAllowsArbitraryLoads` in `Info.plist`). Store tokens in Keychain / Android Keystore (never plain `AsyncStorage` / `SharedPreferences`).
- **Main-thread & battery hygiene:** Never run synchronous disk I/O, large JSON parsing, image decoding, or crypto on the UI thread. Unregister sensors, location listeners, timers, BLE/WebSocket connections, and animation loops on background/unmount.
- **Lifecycle & release readiness:** Verify production bundle ID / applicationId, release signing and ProGuard/R8 keep rules, permission rationale strings, deep-link/Universal-Link URL validation, offline/poor-network states, keyboard avoidance, and notch/home-indicator safe-area insets.

---

<!-- Playbook: references/backend-data-commerce.md -->

# Domain Playbook: Backend APIs, Serverless, Databases & Commerce Integrity

Load this module whenever the project exposes HTTP/RPC/GraphQL endpoints, Server Actions, Edge/Serverless Functions, background workers, database queries, authentication, or financial/order flows.

Every major check below maps to **OWASP Top 10:2021** and CWE identifiers so findings align directly with `preflight-scan.mjs` and SARIF 2.1.0 outputs.

---

## 1. API, Route & Server-Action Security

- **Authentication & Resource-Level Authorization (`OWASP A01:2021` / `CWE-862`, `CWE-639` — P0 if bypassed):**
  - Enforce authentication AND resource-level ownership/tenant authorization (*IDOR check: does principal X own or have role access to resource Y?*) inside every mutating and private read handler—never rely on client UI hiding or middleware path-prefix assumptions alone.
  - **Framework trap:** Next.js Server Actions (`"use server"`), tRPC procedures, Remix/SvelteKit form actions, and webhook routes are public HTTP endpoints. Validate session, role, and input inside the action body itself.
  - Default-deny on admin/internal routes; verify multi-tenant queries always scope by authenticated `tenant_id` / `org_id` from server session state, never from a client-supplied header or body field.
- **Deterministic Boundary Validation (`OWASP A03:2021` / `CWE-20`):**
  - Validate request body, query params, headers, cookies, and path params with a strict schema (`Zod`, `Valibot`, `TypeBox`, `Pydantic`, Go struct validator, Bean Validation) before executing domain logic.
  - Explicitly allowlist writable fields on `PATCH`/`PUT` updates to prevent mass-assignment privilege escalation (e.g. client injecting `role: "admin"`, `isVerified: true`, `balance: 999999`).
  - **Zod v4 `.partial()` & `.refine()` trap:** In Zod v4, calling `.partial()` on a schema with `.default(...)` still injects defaults on omitted fields during `PATCH` (wiping arrays/rates to `[]`/`0`), and `.partial()` on `.refine()` throws at module load. Define explicit partial update schemas without `.default()` and assert `{}` parses to `{}` in contract tests.
  - **Atomic `PATCH` & retry endpoints:** Never simulate edits or retries via `DELETE` followed by `POST` or swallowed `404`s; expose dedicated atomic `PATCH` / retry routes.
- **Injection & Sink Hardening (`OWASP A03:2021` / `CWE-89`, `CWE-78`, `CWE-79`):**
  - Parameterize 100% of SQL, NoSQL, LDAP, and ORM raw queries—flag string concatenation or template literals inside SQL (`db.execute(\`... \${id}\`)`).
  - Avoid shell interpolation (`child_process.exec`, `subprocess(..., shell=True)`, `os.system`); use argument arrays (`execFile`/`spawn` with `shell: false`) and strict allowlists.
- **Transport, Headers, CORS, Rate Limiting & SSRF (`OWASP A05:2021`, `A10:2021` / `CWE-942`, `CWE-918`):**
  - Set `Strict-Transport-Security`, `X-Content-Type-Options: nosniff`, `X-Frame-Options` / CSP `frame-ancestors`, and `Referrer-Policy`.
  - Never combine wildcard CORS (`Access-Control-Allow-Origin: *`) or unvalidated reflected `Origin` headers with `Access-Control-Allow-Credentials: true`.
  - Enforce rate limiting (per-IP and per-account/key) on login, OTP/magic-link, password reset, signup, public forms, search, and expensive compute/AI endpoints.
  - Validate redirect targets against an allowlist of relative paths or trusted origins (prevent open redirects).
  - For outbound fetches using user-supplied URLs (webhooks, avatars, link previews, PDF renderers), block private/loopback/link-local/cloud-metadata IP ranges (`127.0.0.0/8`, `10.0.0.0/8`, `169.254.169.254`, `::1`, `fc00::/7`) after DNS resolution and disable unvalidated redirect hops (SSRF).
- **Cryptographic & Session Hygiene (`OWASP A02:2021`, `A07:2021`):**
  - Hash passwords with `Argon2id`, `scrypt`, or `bcrypt` (never MD5/SHA-1/unsalted SHA-256).
  - Set session cookies with `HttpOnly`, `Secure`, and `SameSite=Lax|Strict`; rotate session IDs on login/privilege change; enforce CSRF protection on cookie-authenticated mutations.

---

## 2. Database, Storage & Query Performance

- **N+1 Queries & Unbounded Reads:**
  - Flag loops executing per-row queries (`await db.query(...)` inside `for`/`map`/`forEach`). Batch with `IN (...)`, SQL `JOIN`, or DataLoader.
  - Enforce pagination (`cursor` or bounded `offset`) and a hard maximum `LIMIT` on every list endpoint—never `SELECT *` unbounded tables into memory.
- **Indexes & Access Policies (`OWASP A01:2021`):**
  - Verify foreign keys, frequent `WHERE` filter columns, `ORDER BY` columns, and tenant keys (`org_id`, `user_id`, `slug`, `status`, `created_at`) have matching single or composite indexes.
  - Audit Postgres/Supabase **Row-Level Security (RLS)** policies (`ENABLE ROW LEVEL SECURITY` + `USING` and `WITH CHECK` on `SELECT`/`INSERT`/`UPDATE`/`DELETE`) and **Firestore/Cloud Storage Security Rules** for missing tenant checks, `create` vs `update` bypasses, or accidental public write/read wildcards.
- **Serverless Connection Pooling & Transactions:**
  - Use serverless-safe connection pooling (PgBouncer, Neon/Hyperdrive/RDS Proxy, HTTP/WebSocket poolers) in Lambda, Vercel/Netlify Functions, and Edge Workers so traffic spikes never exhaust database connections.
  - Wrap multi-step state transitions in atomic transactions (`BEGIN ... COMMIT` / `db.transaction`) with explicit isolation where contention exists.
- **File Uploads (`OWASP A04:2021` / `CWE-434`):**
  - Validate file content via magic bytes/MIME inspection (never file extension or `Content-Type` header alone), enforce max byte size, generate random server-side storage keys (prevent path traversal/overwrites), and serve untrusted user uploads from an isolated asset domain or with `Content-Disposition: attachment` and `X-Content-Type-Options: nosniff`.
  - Ensure all runtime upload directories (`uploads/`) are excluded in `.gitignore` and never committed to source control.

---

## 3. Commerce, Billing, Wallet & Ledger Integrity

Apply whenever the project handles prices, carts, discounts, subscriptions, credits/tokens, payouts, or orders.

- **Zero Client-Trusted Pricing (`OWASP A04:2021` — P0 if violated):**
  - Never accept unit price, subtotal, discount amount, tax, shipping fee, currency, or credit cost from client request payloads. Recompute every total server-side from authoritative database catalog, tax, and promo records at checkout creation time.
  - **4-Layer Pricing & 100% Voucher Parity:** For promos, taxes, service charges, delivery fees, and 100% zero-total vouchers/coupons, trace all 4 layers in lockstep: Schema/DTO -> Server Pricing Engine -> Client Cart/Checkout Preview -> Receipts/Exports.
- **Exact Money Math (P0/P1 if floating-point):**
  - Never use IEEE-754 floating-point math (`0.1 + 0.2`) or SQL `FLOAT`/`DOUBLE`/`REAL` columns for currency, balances, ledger entries, or taxes.
  - Store and compute monetary values in **integer minor units** (e.g. cents, pence, sen, or zero-decimal minor units for JPY/KRW/IDR using safe integers or `BigInt`, paired with ISO-4217 currency code) OR exact fixed-point **`Decimal`** (`NUMERIC(18,4)` / `DECIMAL` in SQL; `decimal.js`, Python `decimal.Decimal`, Go `shopspring/decimal`, Java `BigDecimal`).
  - Document rounding mode (e.g. half-even / banker's rounding or jurisdiction-mandated tax rounding) explicitly in deterministic code.
- **Idempotency & Concurrency Safety:**
  - Require client-supplied or deterministically derived **idempotency keys** stored with unique DB constraints on order creation, payment capture, refund, credit deduction, and payout endpoints.
  - Prevent negative stock or double-spend races under concurrent requests using atomic conditional updates (`UPDATE products SET stock = stock - $qty WHERE id = $id AND stock >= $qty RETURNING stock`) or row-level locks (`SELECT ... FOR UPDATE`) inside a transaction.
  - Model wallets/credits as an append-only immutable ledger (`credit`/`debit` entries + balance invariant check) rather than blind overwrites.
- **Webhook Authenticity & Replay Safety (`OWASP A08:2021` / `CWE-345` — P0 if unverified):**
  - Verify cryptographic HMAC or asymmetric signatures for every payment/billing/identity webhook provider (**Stripe**, **Adyen**, **PayPal**, **Paddle**, **Razorpay**, **Midtrans**, **Xendit**, **LemonSqueezy**, **Clerk**, **GitHub**) against the **raw, unparsed request body bytes** using constant-time comparison (`crypto.timingSafeEqual`).
  - Enforce timestamp tolerance windows where provided (prevent replay attacks) and deduplicate processed `event_id` values in persistent storage (unique constraint) so webhook retries are strictly idempotent.

---

## 4. Operational Readiness, Timeouts & Observability (`OWASP A09:2021`)

- **Outbound I/O Resilience:** Every HTTP, database, queue, and RPC call must define explicit connect/request timeouts, bounded retries with exponential backoff + jitter (only on idempotent/transient `429`/`5xx` errors), and circuit breakers for degraded upstreams.
- **Structured Logging & Redaction (`CWE-532`):** Emit structured JSON logs with request correlation IDs, status codes, and latency. Strip passwords, session cookies, `Authorization` headers, API keys, PAN/CVV payment fields, and raw PII before logs leave the process.
- **Health, Compiled Boot & Graceful Shutdown:** Expose lightweight `/healthz` (liveness) and `/readyz` (upstream dependency check) endpoints without leaking internal hostnames/credentials. Add a compiled-artifact boot smoke check (`node dist/main.js` / NestJS DI container init) because `tsc` and mocked unit tests miss missing DI module imports and runtime schema-load crashes. Handle `SIGTERM`/`SIGINT` by stopping new accepts, draining in-flight requests, flushing telemetry, and closing DB/queue pools cleanly.

---

<!-- Playbook: references/infra-ci-supply-chain.md -->

# Domain Playbook: Infrastructure, CI/CD, Containers, IaC & Supply Chain

Load this module whenever the repository contains `.github/workflows/*`, `Dockerfile*`, `docker-compose*`, Terraform (`*.tf`), Kubernetes/Helm manifests, GraphQL schemas/gateways, lockfiles, or production deployment/observability config.

---

## 1. GitHub Actions & CI/CD Supply-Chain Security (`OWASP A08:2021`)

- **Third-party Action pinning (`CWE-829` — P1):** Pin third-party `uses:` references to **full 40-character commit SHAs** with a version comment (e.g. `uses: actions/checkout@<40-char-sha> # v4.2.2`) rather than mutable branch tags (`@main`, `@master`) or unpinned major tags on privileged workflows.
- **Script injection via `${{ }}` interpolation (`CWE-78` — P0):** Never interpolate untrusted event context (`github.event.issue.title`, `github.event.issue.body`, `github.event.pull_request.title`, `github.event.pull_request.head.ref`, `github.event.comment.body`, `github.head_ref`) directly inside `run:` shell blocks. Bind them to an `env:` variable and quote `"$VAR"` in the shell command.
- **Least-privilege `GITHUB_TOKEN` permissions:** Declare an explicit top-level `permissions: read-all` or `permissions: {}` (or `contents: read`) and grant write scopes (`security-events: write`, `packages: write`, `id-token: write`) only on the single job that requires them.
- **`pull_request_target` isolation (`P0` if checking out PR head):** Never checkout and execute untrusted PR code inside a `pull_request_target` workflow that has access to repository secrets or write tokens.
- **Secret exposure in CI:** Never echo secrets, pass secrets as CLI flags visible in process lists, or upload `.env` / debug dumps as workflow artifacts.

---

## 2. Containers & Dockerfile Hardening (`OWASP A05:2021`)

- **Pinned base images:** Never deploy `FROM node:latest`, `FROM python:latest`, or floating unpinned tags in production Dockerfiles. Pin to a specific version and, for high-security services, an immutable digest (`FROM node:22.14-alpine@sha256:...`).
- **Non-root execution (`CWE-250` — P1):** Switch to a dedicated unprivileged user (`USER node` or `adduser -D app && USER app`) before `ENTRYPOINT`/`CMD`. Avoid `USER root` in final runtime stages.
- **Multi-stage builds & minimal surface:** Separate build/compile toolchains (`builder` stage) from the runtime stage (`distroless`, `alpine`, or slim base). Copy only compiled artifacts and production dependencies; include a thorough `.dockerignore` excluding `.git`, `.env*`, `node_modules`, tests, and local scratch files.
- **No baked secrets:** Never put API keys, tokens, or private keys in `ENV`, `ARG` persisted into final layers, or `COPY . .`. Use BuildKit secret mounts (`--mount=type=secret,...`) during build and runtime secret injection on deploy.
- **Runtime hardening:** Define `HEALTHCHECK` (or orchestrator readiness/liveness probes), set explicit memory/CPU limits in Compose/Kubernetes, drop unnecessary Linux capabilities (`cap_drop: [ALL]`), and use read-only root filesystems where feasible.

---

## 3. Terraform, IaC & Cloud Least-Privilege (`OWASP A05:2021`)

- **Network exposure (`P0` if open management/DB ports):** Flag security groups / firewall rules allowing `0.0.0.0/0` or `::/0` ingress on SSH (`22`), RDP (`3389`), databases (`5432`, `3306`, `27017`, `6379`), or internal admin ports.
- **Storage & encryption:** Require encryption at rest (`encrypted = true`, KMS keys) and TLS in transit on object buckets, block volumes, RDS/managed DBs, and queues. Block public bucket ACLs (`block_public_acls = true`, `restrict_public_buckets = true`) unless explicitly intended for public static assets.
- **IAM least privilege:** Flag wildcard IAM statements (`"Action": "*"`, `"Resource": "*"`, `AdministratorAccess`) on application roles, Lambda execution roles, and CI deploy roles. Prefer OIDC workload identity federation over long-lived static cloud access keys.
- **State & secret hygiene:** Store Terraform state in an encrypted, locked remote backend—never commit `*.tfstate`, `*.tfstate.backup`, or plaintext `*.tfvars` containing credentials. Mark secret variables `sensitive = true`.
- **Kubernetes hygiene (when manifests/Helm exist):** Disallow `privileged: true`, `allowPrivilegeEscalation: true`, `hostNetwork: true`, and `runAsRoot`; set `resources.requests` and `resources.limits`; mount service account tokens only where needed (`automountServiceAccountToken: false`).

---

## 4. Lockfiles, Dependency & Build Provenance Integrity (`OWASP A06:2021`, `A08:2021`)

- **Committed lockfiles & deterministic installs:** Every deployable app MUST commit its lockfile (`package-lock.json`, `pnpm-lock.yaml`, `yarn.lock`, `uv.lock`, `poetry.lock`, `Cargo.lock`, `go.sum`, `Gemfile.lock`) and install in CI/Docker with frozen flags (`npm ci`, `pnpm install --frozen-lockfile`, `uv sync --frozen`, `cargo build --locked`).
- **100% monorepo test execution & read-only lint:** Reconcile CI test commands against all discovered test files (`*.spec.*`, `*.test.*`, `*.test.mjs`, `*.csproj` tests) so workspace globs never silently skip suites; keep CI `lint` scripts read-only (never `--fix` or `--write`).
- **Brand & license provenance:** Verify `license`, `author`, and legal/docs files match the project's true ownership with no leftover upstream template identifiers.
- **Vulnerability & license gates:** Run ecosystem vulnerability scanners (`npm audit --omit=dev`, `pip-audit`, `govulncheck`, `cargo audit`, or OSV-Scanner) in CI; triage critical/high CVEs with upgrades or documented, time-boxed mitigations.
- **Publish & artifact provenance:** For published packages (npm, PyPI, GitHub Releases, container registries), enable trusted publishing / OIDC provenance (`npm publish --provenance`, SLSA attestations, cosign) and verify strict package allowlists (`npm pack --dry-run`) so secrets and tests never ship.
- **No unverified remote scripts:** Flag `curl ... | sh` / `wget ... | bash` in Dockerfiles, setup scripts, and CI steps without SHA-256 checksum verification.

---

## 5. GraphQL Gateway & API Edge Hardening

Apply whenever a GraphQL server, BFF, or API gateway is present:
- **Query depth & complexity limits (`CWE-400` — P1):** Enforce maximum query depth, alias/batching limits, and cost/complexity budgets so cyclic nested queries cannot trigger exponential CPU/DB DoS.
- **Production introspection & playground:** Disable GraphQL introspection and interactive playgrounds (GraphiQL/Sandbox) on unauthenticated production endpoints unless intentionally public.
- **Field-level authz & DataLoader batching:** Enforce authorization at resolver/field boundaries (not only root query level) and use per-request `DataLoader` instances (never shared across requests—prevents cross-user cache leaks).
- **Request size & persisted operations:** Cap HTTP body size and consider persisted queries/allowlisted operations for first-party web/mobile clients.

---

## 6. Secrets Lifecycle, Rotation & Production Observability

- **Secrets rotation, triage & blast radius:** Separate credentials across `dev`, `staging`, and `prod` environments; document rotation procedures; triage scanner outputs to separate PEM validator regexes and synthetic test placeholders from real leaked keys. If any live secret was committed or leaked in logs/CI, treat it as compromised (**P0**) and rotate/revoke immediately—deleting the line in a new commit does not erase git history.
- **Centralized observability:** Configure structured JSON logs (with PII/secret redaction filters), RED/USE metrics (rate, errors, duration, saturation), distributed trace correlation IDs, and error tracking (Sentry/OpenTelemetry) with source maps uploaded privately (never exposed publicly in production bundles unless intended).
- **Actionable alerting & backup verification:** Verify database automated backups/PITR are enabled and restore-tested; ensure alerts fire on sustained 5xx spikes, queue lag, disk/connection saturation, and failed cron/billing jobs without noisy alert fatigue.

---

<!-- Playbook: references/ui-ux-and-web.md -->

# Domain Playbook: UI/UX, Responsive Layout, Accessibility (WCAG 2.2 AA) & Web Performance

Load this module whenever the project renders a Web, SaaS, Storefront, Dashboard, or Hybrid Webview (Electron/Tauri/Capacitor) UI.

---

## 1. Responsive Breakpoints & Overflow Traps (`WCAG 1.4.10 Reflow`)

Audit every shell, navbar, sidebar, drawer/modal, data table, card grid, and form across:
- **Mobile:** `320px`, `375px`, `390px`
- **Tablet:** `768px`
- **Desktop / Ultra-wide:** `1024px`, `1280px`, `1440px`, `1920px`

### High-Frequency Layout Defects
- **Zero horizontal overflow (`WCAG 1.4.10`):** `document.documentElement.scrollWidth <= window.innerWidth` at every breakpoint from `320px` to `1920px`. Flag `html/body { overflow-x: hidden }` used as a band-aid (note: `overflow-x: clip` preserves `position: sticky`, but the overflowing descendant must still be fixed at its root).
- **`100vw` scrollbar trap:** Replace `w-screen` / `width: 100vw` inside vertically scrollable documents with `w-full` / `100%` so classic scrollbars never trigger a `15px` horizontal leak.
- **Flex & Grid blowout:** Flex/grid children holding dynamic text, URLs, emails, hashes, or localized strings MUST set `min-w-0` on the flex/grid container and use `truncate`, `break-words`, or `line-clamp-*`.
- **Rigid widths & wide tables:** Flag fixed widths (e.g. `w-[480px]`, `min-w-[640px]`) lacking responsive prefixes or an `overflow-x-auto` scroll container with accessible scroll cues.
- **Dynamic viewport height & safe areas:** Prefer `100dvh` (`min-h-dvh`) over `100vh` (with progressive `100vh` fallback only when immediately followed by `100dvh`); honor `env(safe-area-inset-*)` on notched/mobile viewports.
- **Sticky/fixed occlusion (`WCAG 2.4.11 Focus Not Obscured`):** Sticky headers, cookie banners, bottom navbars, floating action buttons (FABs), and toast stacks must NEVER cover focused inputs, links, or primary form submit buttons. Maintain a documented, bounded `z-index` token scale and set `scroll-margin-top` / `scroll-padding-top` to match sticky header height.

### Design Tokens, Dark Mode & Reduced Motion
- **Token hygiene:** Consolidate magic hex colors, spacing steps, radii, and shadows into design tokens—CSS custom properties, Tailwind v3 `tailwind.config.*`, or **Tailwind v4 `@theme` blocks** (`@theme { --color-brand: ...; --font-sans: ...; }`). Avoid unlayered `!important` overrides outside reduced-motion resets.
- **Visual hierarchy:** Enforce consistent container max-widths, page gutters, vertical section rhythm, equalized grid card heights (`h-full flex flex-col` + `mt-auto` on footer actions), and a single unmistakable primary CTA per view.
- **Dark mode & `color-scheme`:** Declare `color-scheme: light dark` (or explicit per-theme `color-scheme`) on `:root` so native form controls, scrollbars, and autofill never render dark-on-dark or white-on-light invisible text. Avoid relying on Tailwind `dark:` variants inside custom dark themes that do not toggle `.dark` on `<html>`; verify contrast and layout in **every** supported theme live.
- **CSS specificity & overlay width traps:** Audit utility merges where attribute selectors (e.g. `data-[side=right]:w-3/4`) override `sm:max-w-*`, and avoid negative margins (`-mx-4 -mb-4`) on `DialogFooter` inside `p-0 overflow-hidden` containers.
- **Motion & timer safety:** Wrap transitions, parallax, marquee loops, and auto-playing animations in `@media (prefers-reduced-motion: reduce)` fallbacks (or Tailwind `motion-reduce:*`). Ensure `useEffect` cleanup resets polling/active refs whenever clearing `setTimeout`/`setInterval` so React StrictMode double-mounts never stall state.

---

## 2. Typography, Locale & Font System

- **Font delivery & CLS:** Use `next/font`, self-hosted `.woff2` `@font-face` with `font-display: swap` / `optional`, or a single deduplicated `<link>` with `preconnect`. Remove duplicate imports and unused weights.
- **Family discipline:** Restrict to 1–2 intentional font families (+ monospace for code, IDs, metrics). Flag accidental fallback leaks (`Times New Roman` / unstyled system serif).
- **Scale, measure & line-height:** Maintain a clear scale (`h1 > h2 > h3 > body > caption`) using `clamp()` or clean responsive steps so mobile headings never clip. Keep long-form reading width within `55–75ch` (`max-w-prose`); body line-height `1.5–1.7`, headings `1.1–1.25`.
- **Minimum font sizes (`WCAG 1.4.4` & iOS Safari):** Essential UI copy `>= 12–14px` (body `14–16px`); mobile `<input>`, `<textarea>`, and `<select>` MUST be **`>= 16px`** to prevent iOS Safari forced auto-zoom.
- **Numeric precision:** Apply `font-variant-numeric: tabular-nums` (`tabular-nums`) to prices, counters, timers, tables, and live metrics so digits align cleanly without horizontal jitter.
- **Global i18n & RTL readiness:** Use logical properties (`ms-*`/`me-*`, `ps-*`/`pe-*`, `text-start`) where multi-locale or RTL languages are supported; format numbers, dates, and currencies via `Intl.NumberFormat` / `Intl.DateTimeFormat`; keep one consistent language per surface.

---

## 3. Complete UX State Matrix & Interactive Hardening

Every async screen, data view, widget, and form must implement all seven states:
1. **Loading:** Layout-matched skeleton or non-jumping spinner preserving container height (zero CLS).
2. **Empty:** Clear explanation + actionable next-step CTA (never an empty white/black box).
3. **Error:** Human-readable message + retry/recovery action (never raw HTTP codes, stack traces, or JSON dumps).
4. **Silent-failure prevention:** Submitting an empty or invalid form MUST render visible field-level or banner validation feedback—never silently no-op.
5. **Double-submit lock:** Disable or show pending state on submit buttons during async mutations; protect destructive actions with explicit confirmation.
6. **Interactive, Portal & Overlay Inventory Sweep:** Distinct `:hover`, `:focus-visible`, `:active`, and `:disabled` styles. Inventory every `Dialog`, `Sheet`, `Drawer`, and `Popover` and verify:
   - Inline alerts/status banners render *inside* the active modal surface (never behind backdrops).
   - Tall modals use bounded flex containers (`flex max-h-[90dvh] flex-col overflow-hidden p-0`) with sticky header/footer and an explicit Cancel action (without duplicate close buttons).
   - Zero native `<select>` elements inside custom popovers/datepickers; modals trap focus, close on `Escape`, restore focus, and release scroll lock on unmount.
7. **Not-found, settings 1:1 & zero-404 asset discipline:** Custom `404` page and error boundary (`error.tsx`, `ErrorBoundary`). Map every setting 1:1 to one canonical control (no duplicate settings cards), replace `DELETE`+`POST` edit chains with atomic `PATCH`, and use committed HTTP-200 status manifests (e.g. `status.json`) for optional client/vendor bundles so missing optional assets never emit console `404` noise.

---

## 4. Accessibility (`WCAG 2.2 Level AA`)

Map every accessibility finding to its WCAG 2.2 criterion:

| WCAG 2.2 Criterion | Requirement & Verification Check |
| :--- | :--- |
| **`1.1.1` Non-text Content** | Meaningful `alt` on content images; `alt=""` on decorative media; fallback (`onError`/placeholder) so broken remote URLs never render shattered icons. |
| **`1.3.1` Info & Relationships** | Semantic landmarks (`<header>`, `<nav>`, `<main>`, `<footer>`), single `<h1>` per route, sequential headings without skipped levels, explicit `<label htmlFor>` / `aria-describedby` / `aria-invalid` on form controls. |
| **`1.4.3` Contrast (Minimum)** | Normal text `>= 4.5:1`; large text (`>= 24px` or `>= 18.66px` bold) `>= 3.0:1` across both light and dark themes. |
| **`1.4.11` Non-text Contrast** | UI control boundaries (inputs, checkboxes, toggles, focus rings) and meaningful icons/chart elements `>= 3.0:1` against adjacent backgrounds. |
| **`2.4.7` Focus Visible** | Every keyboard-focusable control renders a clear `:focus-visible` indicator; never apply `outline: none` without a visible replacement. |
| **`2.4.11` Focus Not Obscured** | Sticky headers, bottom bars, banners, and FABs never completely cover focused controls or primary CTAs. |
| **`2.5.8` Target Size (Minimum)** | Minimum interactive target **`24×24px`** (WCAG 2.2 AA floor) with adequate spacing; **`>= 44×44px`** ergonomic target on mobile/touch viewports (`<= 768px`) and **`>= 48×48px`** on POS/kiosk touch surfaces, counting enclosing `<label>` hit areas for checkboxes/radios. |
| **`3.1.1` Language of Page** | Valid `<html lang="...">` matching primary page language; `lang` attribute on inline foreign-language passages where relevant. |
| **`4.1.2` Name, Role, Value** | Native `<button>`/`<a>` instead of clickable `<div>`/`<span>`; `aria-label` on icon-only buttons; valid `aria-labelledby` targets (no dangling IDs); no duplicate `id` attributes; proper roles (`tab`, `menuitem`, `switch`, `dialog`). |

---

## 5. SSR/App-Router Hygiene, Core Web Vitals & SEO

### Modern SSR / App-Router Hygiene
- **Client boundary discipline:** Push `'use client'` (Next.js App Router) or client-hydration islands (Astro/Nuxt/SvelteKit) down to interactive leaves rather than making entire layouts client-only.
- **Zero hydration mismatches:** Never read `new Date()`, `Math.random()`, `window`, `document`, `matchMedia`, or `localStorage` synchronously during initial SSR render without safe client mounting.
- **Safe caching:** Verify personalized/authenticated responses set `Cache-Control: private, no-store` (or opt out of static ISR/CDN caching) so User A's HTML or RSC payload is never served to User B.

### Core Web Vitals Budgets
Verify via `npx prodseal dom-audit <url>` (buffered `PerformanceObserver` entries) or Chrome DevTools / Lighthouse traces:
- **`LCP <= 2.5s`:** Preload or mark the hero media `fetchPriority="high"` (`priority` in `next/image`); never set `loading="lazy"` on above-the-fold LCP images; eliminate render-blocking `<head>` scripts and client waterfall fetches before initial paint.
- **`CLS <= 0.1`:** Provide explicit `width`/`height` or CSS `aspect-ratio` (or properly sized positioned container for `fill` images) on every image, video, ad slot, and async embed; reserve height for dynamic banners.
- **`INP <= 200ms`:** Avoid long synchronous main-thread tasks on click/input; code-split heavy charts, rich editors, and modals; virtualize lists exceeding ~200 rows.
- **Asset budgets:** Flag unoptimized raster images `> 300 KB`; prefer WebP/AVIF, responsive `srcset`/`sizes`, and immutable cache headers (`Cache-Control: public, max-age=31536000, immutable`) on fingerprinted static assets.

### Public Web SEO & Social Metadata
- Unique `<title>` and `<meta name="description">` per route; canonical `<link rel="canonical">`.
- Complete OpenGraph (`og:title`, `og:description`, `og:image`, `og:type`, `og:url`) and Twitter/X Card tags (`twitter:card`, `twitter:image`).
- Valid `robots.txt`, XML `sitemap.xml`, favicon + Apple touch icon + web app manifest, and structured JSON-LD (`Organization`, `SoftwareApplication`, `Product`/`Offer`, `Article`, `BreadcrumbList`) validated against schema.org.

---

<!-- Template: templates/audit-report-template.md -->

# Production-Grade Audit Report: <Project Name>

> [!IMPORTANT]
> **Verdict:** `SHIP READY` | `NEEDS FIXES` | `BLOCKED`
> **Deterministic Readiness Score:** `<XX / 100>` *(computed by `score-audit.mjs`; any P0 or red critical gate caps score at `<= 69` and locks verdict to `BLOCKED`)*
> **Detected Stack & Archetypes:** `<e.g., Next.js 15 + Hono API + Postgres/Drizzle + GitHub Actions>`
> **Active Playbooks:** `<ui-ux-and-web | backend-data-commerce | ai-agents-cli-native | infra-ci-supply-chain>`
> **Audit Scope & Commit:** `<branch @ short-sha | working tree>` · **Date:** `<YYYY-MM-DD>`

---

## 1. Deterministic 5-Pillar Score Breakdown

| Pillar | Weight | Score | Status | Deductions & Key Notes |
| :--- | :---: | :---: | :---: | :--- |
| Build, Types, Tests & Anti-Gaming | 20 | `XX/20` | Pass / Warn / Fail | |
| Architecture, Duplication & Dead Code | 15 | `XX/15` | Pass / Warn / Fail | |
| Copy, Placeholders, Slop & Brand Hygiene | 15 | `XX/15` | Pass / Warn / Fail | |
| Security, Secrets, Data & Reliability | 25 | `XX/25` | Pass / Warn / Fail | |
| Domain Excellence (Active Playbooks) | 25 | `XX/25` | Pass / Warn / Fail | |
| **Total (Deterministic)** | **100** | **`XX/100`** | **`<VERDICT>`** | `P0: <n> · P1: <n> · P2: <n> · P3: <n>` |

*Scoring formula: P0 = −15, P1 = −5, P2 = −2, P3 = −0.5 (max −3 total), floored at `0` per pillar. Hard invariants: `BLOCKED` if `P0 >= 1`, live secret found, or build/typecheck/tests fail (`score <= 69`); `NEEDS FIXES` if `P0 == 0` and (`P1 >= 1` or `score < 85`); `SHIP READY` if `P0 == 0`, `P1 == 0`, all active gates green, and `score >= 85`.*

---

## 2. Deterministic Preflight & CI Receipts

Every row must reflect an actually executed command. Any gate not executed MUST be marked `N/A (not run)` — never `Pass`.

| Check / Gate | Exact Command | Exit Code | Result | Receipt Summary |
| :--- | :--- | :---: | :---: | :--- |
| Preflight Scanner | `npx prodseal scan . --format json` | `0` | Pass / Warn / Fail | `<files scanned, bucket counts, baseline delta>` |
| Typecheck | `<tsc --noEmit / pyright / cargo check>` | `0` | Pass / Fail / N/A | `<error count>` |
| Lint & Format | `<eslint / biome / ruff / clippy>` | `0` | Pass / Warn / Fail / N/A | `<errors / warnings>` |
| Test Suite | `<vitest run / pytest / go test / node --test>` | `0` | Pass / Fail / N/A | `<executed / discovered test files; passed / failed / skipped>` |
| Production Build | `<npm run build / cargo build --release>` | `0` | Pass / Fail / N/A | `<bundle / build notes>` |
| Runtime Boot / DI | `<node dist/main.js / healthcheck>` | `0` | Pass / Fail / N/A | `<DI init + compiled boot verification>` |
| Dependency Audit | `<npm audit --omit=dev / pip-audit / cargo audit>` | `0` | Pass / Warn / Fail / N/A | `<critical / high / moderate>` |
| Runtime / Live Probe | `<npx prodseal dom-audit <url> --viewport both / API / CLI smoke>` | `0` | Pass / Fail / N/A | `<overflow, WCAG contrast, occlusion, LCP/CLS, console/network>` |

### Audited Inline Suppressions
*(List every `prodseal-ignore-next-line` directive surfaced by the scanner, or write `None.`)*

| Location | Rule ID | Stated Reason | Reviewer Verdict |
| :--- | :--- | :--- | :---: |
| `path/to/file.ts#L12` | `<rule-id>` | `<reason>` | Valid / Remove |

---

## 3. Prioritized Findings (`P0 → P3`)

Use **repo-relative** clickable links (`path/to/file.ts#L10-L25`) so links render cleanly across GitHub PRs, Markdown viewers, and SARIF. Never include unredacted secret values.

### P0 — Release Blockers
*(Write `None detected.` if zero P0 issues remain.)*

#### `[P0-01]` <Concise Issue Title>
- **Location:** [`src/path/to/file.ts#L10-L25`](src/path/to/file.ts#L10-L25)
- **Standard / Rule:** `<e.g., OWASP A01:2021 / CWE-862 / WCAG 2.4.11 / rule-id>`
- **Evidence & Impact:** <Exact code, symbol, or runtime output and concrete user/security/operational impact>
- **Recommended Fix:** <Specific, surgical code or configuration change>

### P1 — High Priority

#### `[P1-01]` <Concise Issue Title>
- **Location:** [`src/path/to/file.tsx#L40-L62`](src/path/to/file.tsx#L40-L62)
- **Standard / Rule:** `<e.g., WCAG 1.4.3 / OWASP LLM10:2025 / rule-id>`
- **Evidence & Impact:** <Exact verified evidence>
- **Recommended Fix:** <Specific surgical fix>

### P2 — Medium Priority

#### `[P2-01]` <Concise Issue Title>
- **Location:** [`src/path/to/module.ts#L1-L30`](src/path/to/module.ts#L1-L30)
- **Standard / Rule:** `<rule-id or domain guideline>`
- **Evidence & Impact:** <Exact verified evidence>
- **Recommended Fix:** <Specific surgical fix>

### P3 — Polish
- **`[P3-01]`** [`src/path/to/component.tsx#L12`](src/path/to/component.tsx#L12): <Brief verified evidence + polish recommendation>

---

## 4. 4-Wave Remediation Plan & Stop-Hook Verification

1. **Wave 1 — P0 Release Blockers, Secrets, Authz & Data/Money Integrity**
   - `<List exact P0 IDs and files; confirm external actions like key rotation if any>`
2. **Wave 2 — Architecture Deduplication, Dead Code & Dev-Copy/Slop Cleanup**
   - `<List exact P1/P2 architecture & copy IDs>`
3. **Wave 3 — Domain Hardening (UI Overflow/WCAG 2.2 AA/UX, API Resilience, Agent Bounds, CLI Ergonomics, Infra/CI)**
   - `<List exact domain hardening IDs>`
4. **Wave 4 — Performance (Core Web Vitals), Metadata/Packaging & Final Stop-Hook Verification**
   - Re-run every Section 2 gate + `score-audit.mjs` after the final edit. No wave is complete while any active gate is red.

### Before → After Delta *(Fixing Mode Only)*
| Metric | Before | After |
| :--- | :---: | :---: |
| Verdict | `<BLOCKED / NEEDS FIXES>` | `<SHIP READY>` |
| Deterministic Score | `<XX/100>` | `<XX/100>` |
| P0 / P1 / P2 / P3 Counts | `<a / b / c / d>` | `<0 / 0 / c' / d'>` |
| Remaining External Actions | — | `<e.g., rotate leaked key, configure DNS/HSTS, or None>` |
