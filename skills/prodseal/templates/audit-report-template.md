# Production-Grade Audit Report: <Project Name>

> [!IMPORTANT]
> **Verdict:** `SHIP READY` | `NEEDS FIXES` | `BLOCKED`
> **Deterministic Readiness Score:** `<XX / 100>` *(computed by `score-audit.mjs`; any P0 or red critical gate caps score at `<= 69` and locks verdict to `BLOCKED`)*
> **Detected Stack & Archetypes:** `<e.g., Next.js 15 + Hono API + Postgres/Drizzle + GitHub Actions>`
> **Active Playbooks:** `<ui-ux-and-web | backend-data-commerce | ai-agents-cli-native | infra-ci-supply-chain | security-chains-and-ledger-invariants>`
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

*Scoring formula: P0 = −15, P1 = −5, P2 = −2, P3 = −0.5 (max −3 per pillar), floored at `0` per pillar. Hard invariants: `BLOCKED` if `P0 >= 1`, live secret found, or build/typecheck/tests fail (`score <= 69`); `NEEDS FIXES` if `P0 == 0` and (`P1 >= 1` or any non-critical gate fails [`lint`/`deps`/`runtime`] or `score < 85`); `SHIP READY` if `P0 == 0`, `P1 == 0`, all active gates green, and `score >= 85`.*

---

## 1.5 Crown-Jewel, Invariant & Audit Coverage Ledger

- **Crown Jewels & Trust Boundaries:** `<e.g., Vault balances, session/JWT keys, tenant PII, admin IPC; boundaries: Unauth -> Auth -> Cross-Tenant -> Webhook/Cron -> Admin/Signer>`
- **Core Invariants & Contract Parity Verified:** `<e.g., (1) aggregate == sum(ledger_entries); (2) directional rounding favors solvency; (3) legal state-machine transitions only; (4) Cross-Layer Contract Parity: Client Type/Form <-> API DTO/Validator <-> Service/ORM <-> DB Schema/Migration>`
- **Entrypoints Audited:** `<X / Y mutating and private-read/export entrypoints inspected (HTTP/GraphQL queries & mutations/RPC/Server Actions/workers/contracts)>`
- **Triaged-Safe Scanner Leads:** `<N verified non-exploitable / by-design scanner leads logged in gates.json triagedSafe>`
- **Challenger Refutes / Downgrades:** `<N candidate findings retracted or downgraded by Skeptic Refute Pass + ALWAYS REJECTED calibration (cite rule/file or "None")>`
- **Untouched / Deferred Surfaces:** `<Any uninspected modules/jobs or unexecuted live flows and exact reason>`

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

Use **repo-relative** clickable links (`path/to/file.ts#L10-L25`) so links render cleanly across GitHub PRs, Markdown viewers, and SARIF. Never include unredacted secret values. P0/P1 findings MUST include a deterministic trace and pass Control-Test (never speculative `"could/might/possibly"` claims).

### P0 — Release Blockers
*(Write `None detected.` if zero P0 issues remain.)*

#### `[P0-01]` <Concise Issue Title>
- **Location:** [`src/path/to/file.ts#L10-L25`](src/path/to/file.ts#L10-L25)
- **Standard / Rule:** `<e.g., OWASP A01:2021 / CWE-862 / WCAG 2.4.11 / rule-id>`
- **Exploit / Failure Trace & Control-Test:** `<Actor -> Input/Sequence -> file:line -> Concrete Impact; verified against upstream guards, types, DB constraints, and intended design>`
- **Evidence & Impact:** <Exact code, symbol, or runtime output and concrete user/security/operational impact>
- **Recommended Fix:** <Specific, surgical code or configuration change at the canonical trust boundary>

### P1 — High Priority

#### `[P1-01]` <Concise Issue Title>
- **Location:** [`src/path/to/file.tsx#L40-L62`](src/path/to/file.tsx#L40-L62)
- **Standard / Rule:** `<e.g., WCAG 1.4.3 / OWASP LLM10:2025 / rule-id>`
- **Exploit / Failure Trace & Control-Test:** `<Actor -> Input/Sequence -> file:line -> Concrete Impact; verified against upstream guards and intended design>`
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
