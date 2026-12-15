# Changelog

All notable changes to `prodseal` are documented in this file.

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
