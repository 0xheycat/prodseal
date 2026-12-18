# Changelog

All notable changes to `prodseal` are documented in this file.

## [1.2.0] - 2026-12-18

### Added
- **96 Deterministic Rules (+22 New Rules) & Polyglot Expansion (`rules-catalog.mjs`, `domain-analyzers.mjs`):**
  - **7 new redaction-first `secrets_and_env` rules (`P0`):** `telegram-bot-token`, `discord-webhook-url`, `openrouter-api-key` (prioritized before `openai-api-key`, with `openai-api-key` updated to exclude `or-v1-`), `cloudflare-api-token`, `digitalocean-access-token`, `vault-or-age-secret-key`, and context-gated `crypto-private-key-hex` (suppressing non-key identifiers, trivial patterns, hashed public curve/EIP-1967 slot constants, and test-only dev key #0). Expanded `hardcoded-secret-assignment` and hex private-key matching to catch prefixed identifiers (`OPENAI_API_KEY`, `DEPLOYER_PRIVATE_KEY`, `JWT_SIGNING_SECRET`, `PROD_DB_PASSWORD`, etc.).
  - **15 new polyglot security, ledger, frontend & infra sink rules:** `jwt-weak-or-unverified`, `polyglot-unsafe-deserialization` (Java, C#, PHP, Ruby, JS), `xxe-external-entities-enabled` (Python, PHP, C#, Java), `ssti-dynamic-template-compile` (Jinja/Mako/Twig/EJS/Pug/Handlebars), `nosql-operator-or-where-injection`, `mass-assignment-or-proto-pollution` (Rails, Laravel, Prisma, JS), `php-loose-security-comparison`, `timing-unsafe-secret-comparison` (including 6-line `timingSafeEqual` length-guard window check), `cors-credentials-origin-reflection`, `postmessage-wildcard-target`, `csp-unsafe-eval-or-wildcard-script`, `unverified-remote-pipe-exec`, `predictable-temp-file-path`, stack-agnostic `ledger-or-contract-safety-trap` (Solidity `tx.origin`, hardcoded zero slippage, `deadline = block.timestamp` on non-UI modules), and `external-script-missing-sri`.
  - **Expanded Polyglot & Archetype Discovery:** Added `.sol`, `.vy`, `.move`, `.graphql`, `.gql`, and `.proto` to `CODE_EXTS` (with JS-like / hash-comment lexical stripping), Android/Kotlin (`AndroidManifest.xml`), Swift/Apple (`Info.plist`), and stack-agnostic `web3-ledger` detection routing to `references/security-chains-and-ledger-invariants.md`.
- **Anti-Shallow Cross-Codebase Audit Protocol & 5th Playbook (`SKILL.md`, `references/*.md`, `audit-report-template.md`):**
  - **8 deep-audit forcing mechanisms in `SKILL.md`:** Crown-Jewel / Trust-Boundary / 100% Mutating & Private-Read/Export Entrypoint inventory, Cross-Layer Contract Parity (`Client <-> DTO <-> ORM <-> DB Schema`), Invariant & Alternative-Entrypoint derived-state sweep, Single-Class Sibling sweep, `A -> B -> C` attack-chain synthesis, Negative-Space Coverage Ledger, Gate 1 Control-Test + deterministic exploit trace requirement (banning speculative `"could/might/possibly"` in `P0/P1`), explicit `ALWAYS REJECTED` anti-noise calibration, and a 4th read-only subagent role (**Adversarial Challenger / Skeptic Refute Pass**).
  - **New 5th progressive playbook (`skills/prodseal/references/security-chains-and-ledger-invariants.md`):** 10 Universal Financial, Cryptographic & On-Chain/Off-Chain Ledger Invariants (stack-agnostic across EVM `.sol`/`.vy`, Rust/Account VMs, Move `.move`, Web3 frontends/backends/RPCs, and fiat ledgers), plus the Compositional `A -> B -> C` Attack-Chain Matrix and Modern Autonomous AI Hacking-Agent Defense Matrix.
- **Runtime, Scoring, CLI & CI Upgrades:**
  - `dom-audit-probe.js`: Added `ariaHiddenFocusable`, `nonSemanticClickables`, and `securitySignals` (`mixedContentUrls`, `externalScriptsMissingSri`, `passwordInputsMissingAutocomplete`) plus summary counters.
  - `score-audit.mjs`: Added `triagedSafe` verified-lead triage in `externalGates` (requires `reason.trim().length >= 8`, preserves finding `fingerprint`, excludes verified safe scanner leads from deductions, and prints `Triaged Safe` receipts).
  - **Single-pass multi-output CI (`preflight-scan.mjs`, `action.yml`):** Added `--sarif-out`, `--markdown-out`, and `--json-out` flags to `prodseal scan` so `action.yml` executes one scan pass (~3x faster CI) while writing JSON, SARIF 2.1.0, and `GITHUB_STEP_SUMMARY`.
  - **Adapter lifecycle (`bin/cli.mjs`, `src/installer.mjs`):** Added `npx prodseal update` and `npx prodseal doctor --check-drift` (with `--target` filtering, stale extra-file detection, and `--global` relative path formatting).
  - **Relative Markdown link verification (`scripts/verify-adapters.mjs`):** Added `verifyRelativeMarkdownLinks()` across 12 Markdown files (31 links) including balanced parentheses and HTML `<img>`/`<source>` attributes, plus standalone adapter link/`<SKILL_DIR>` leakage guards.

### Improved
- **Playbooks, Scoring Parity & Docs (`SKILL.md`, `references/*.md`, `build-adapters.mjs`, `README.md`, `docs/index.html`):**
  - Deepened all 4 existing playbooks & report template: HTTP-200 soft-error & out-of-order stale filter/tab async race checks, `postMessage`/SRI/Web Cache Deception (`ui-ux-and-web.md`); 10-variant BOLA/IDOR, BOPLA/BFLA, 7-path ATO, JWT/OAuth2/WebSocket CSWSH, HTTP/2 single-packet TOCTOU, IP-pinned SSRF, polyglot injection & `timingSafeEqual` (`backend-data-commerce.md`); indirect prompt-injection kill chains, zero-secret system prompts, Skill/MCP dropper checks (`npx -y`/`uvx`/`postinstall`) & `FROZEN_PATHS` self-edit deny-list, read-only vs mutating lane isolation, variance gate, screen/voice-agent & Android/Swift checks (`ai-agents-cli-native.md`); SSR/standalone & reverse-proxy interlocks, request smuggling, safe auto-ban, `mkdtemp` & link hygiene (`infra-ci-supply-chain.md`); Section 1.5 Coverage + Challenger Ledger & P0/P1 Control-Test traces (`audit-report-template.md`).
  - Calibrated `wildcard-cors` to `P2` (keeping `cors-credentials-origin-reflection` as `P0`) and aligned scoring formula copy (`max -3 per pillar`, `NEEDS FIXES` non-critical gate rule) across `SKILL.md`, `audit-report-template.md`, and `chatgpt-project-instructions.md`.
  - Rewrote standalone rule adapters (`dist/adapters/**`), `claude-project-instructions.md`, and `universal-full-prompt.md` per target path so zero `<SKILL_DIR>` or broken `./` relative links remain in generated outputs.
  - Expanded test suite from `36` to **`53` tests across 12 suites**, covering ReDoS/redaction bypasses, polyglot FP immunity, DOM runtime signals, `triagedSafe` anti-gaming, shared `.agents/` drift/`update` lifecycle, and adapter verification.

### Fixed
- **Scanner Performance, ReDoS & Redaction Security (`rules-catalog.mjs`, `domain-analyzers.mjs`):**
  - Replaced `isPemValidatorRegex` with a linear `O(n)` `findRegexDefinitionSpans` span scanner, eliminating exponential ReDoS (`O(2^n)`) on backslash sequences and preventing trailing `.replace(/.../)` calls or embedded `-example-`/`-dummy-` tokens or comment words (`commit`) from suppressing real secret redaction.
  - Refined synthetic low-entropy test-fixture triage in `tests/` while preserving strict detection of live keys and high-entropy test leaks.
  - Eliminated quadratic `O(n^2)` minified-line backtracking (`~30ms` on 270 KB single-line bundles vs `14.47s`), enforced `> 1500`-char line skips across all helper analyzers, stripped inline comments cleanly via `cleanNoRegexLines`, and fixed polyglot false positives (PHP `allowed_classes => false` & metadata suffixes, TS `.permit!()`, static Flask `render_template_string`, digest/local-var `timingSafeEqual`, balanced `postMessage` 2nd-arg parsing, `;`-isolated CSP directives, JSX `=>`-safe `<script>` SRI scanning, and `alloy` manifest scoping).
- **Installer, DOM Runner & CI Bash Hardening (`src/installer.mjs`, `src/dom-runner.mjs`, `action.yml`):**
  - Resolved shared `AGENTS.md` and `.agents/skills/prodseal` target collisions in `doctorProdseal` / `updateProdseal`, enforced per-command flag validation (`exit 2` on invalid flags or empty `--target=`), and supported `--target` filtering in `doctor`.
  - Fixed multi-viewport `#fragment` URL navigation timeouts in `src/dom-runner.mjs` by resetting to `about:blank` between viewports, and replaced `xargs` trimming in `action.yml` with quote-safe pure bash parameter expansion.

## [1.1.0] - 2026-12-16

### Added
- **New Domain Analyzer (`domain-analyzers.mjs`) & 8 Deterministic Rules (74 total):**
  - `mutating-lint-script` (P1): flags `lint` scripts using `--fix` or `--write` instead of failing read-only.
  - `zod-partial-default-injection` (P1): flags `.partial()` on Zod schemas with `.default(...)` or `.refine(...)`.
  - `uploads-dir-not-gitignored` (P1): flags non-empty runtime `uploads/` directories missing from `.gitignore`.
  - `css-specificity-overlay-trap` (P2): flags `data-[side=right|left]:w-3/4` paired with `sm:max-w-*` and `-mx-4 -mb-4` footer clipping traps.
  - `native-blocking-messagebox` (P2): flags raw `MessageBox.Show()` calls in C# desktop apps.
  - `native-tiny-font-size` (P2): flags sub-10pt XAML `FontSize` values.
  - `native-destructive-default-checked` (P1): flags destructive data-removal XAML checkboxes defaulting to `IsChecked="True"`.
  - `hardcoded-staging-origin` (P1): flags hardcoded staging URLs or `StagingOrigin` fallbacks in non-test source.
- **.NET / WPF / XAML Stack & Workspace Discovery:** Detects `*.sln` / `*.csproj` across `desktop/`, `mobile/`, `windows/`, `native/`, `tools/`, `plugins/`, and `extensions/` monorepo directories.
- **Monorepo Test Inventory (`testInventory`):** Discovers and summarizes all `*.spec.*`, `*.test.*`, `*.test.mjs`, `*Tests.cs`, `pytest`, `go-test`, and `rust-test` files so CI globs cannot silently skip suites.
- **Live DOM & CDP Enhancements (`dom-audit-probe.js` + `src/dom-runner.mjs`):**
  - Detects open `[role="dialog"]` / `[role="alertdialog"]` / `dialog[open]` viewport overflow, native `<select>` inside overlays/popovers, and `[role="alert"]`/`[role="status"]` feedback rendered outside open dialogs (`dialogIssues`).
  - Captures CDP `consoleErrors` and HTTP `>= 400` / failed `failedRequests` per viewport.
- **Playbook & Skill Hardening:** Updated `SKILL.md`, all 4 `references/*.md` playbooks, and `audit-report-template.md` with portal/overlay sweeps, 4-layer pricing/voucher parity, NestJS/DI compiled boot smoke checks, 1:1 settings deduplication, optional vendor HTTP-200 status manifests, and .NET desktop anti-tamper & uninstaller safety checks.

### Fixed
- Refined `redactLineSecrets` to skip PEM header/footer validator regexes (without embedded base64 key material) and synthetic DB URL placeholders inside test files, while keeping real secret detection and redaction strictly intact.

## [1.0.1] - 2026-12-10

### Added
- Added `tablet` (`768x1024`), `laptop` (`1280x800`), `all`, and custom `WxH` viewport presets to `prodseal dom-audit`.

## [1.0.0] - 2026-12-01

### Added
- Initial release of `prodseal`: zero-dependency preflight scanner, redaction-first secret engine, SARIF 2.1.0 output, deterministic 5-pillar scorer, headless CDP DOM metrology probe, and multi-agent installer for 12+ platforms.
