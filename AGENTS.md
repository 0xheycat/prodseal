# `AGENTS.md` — Contributor & Agent Guide for Developing `prodseal`

This file provides repository instructions for AI coding agents and human contributors working **on the `prodseal` codebase itself**.

> **Important Gemini CLI Note:** Do **not** create a root `GEMINI.md` file in this repository. Gemini CLI extensions eagerly load a root `GEMINI.md` on every turn when `contextFileName` is omitted, which defeats progressive skill disclosure for users installing `prodseal` via `gemini extensions install`. Keep repo-development guidance here in `AGENTS.md`.

## Repository Architecture (Single Source of Truth)

```text
skills/prodseal/               # Canonical skill authored by humans
  SKILL.md                     # Portable agentskills.io workflow (<= 1024-char description)
  references/                  # 5 progressive-disclosure domain playbooks
    ui-ux-and-web.md
    backend-data-commerce.md
    ai-agents-cli-native.md
    infra-ci-supply-chain.md
    security-chains-and-ledger-invariants.md
  scripts/
    rules-catalog.mjs          # Standards-mapped rule definitions (OWASP, CWE, WCAG, CWV)
    preflight-scan.mjs         # Zero-dep deterministic scanner (text/json/markdown/sarif)
    score-audit.mjs            # Deterministic 5-pillar weighted rubric & hard-cap verdict engine
    dom-audit-probe.js         # Self-contained Browser/CDP/Playwright DOM & WCAG 2.2 AA probe
  templates/
    audit-report-template.md   # Portable repo-relative report template
bin/cli.mjs                    # `npx prodseal` entrypoint (scan, score, dom-audit, init, update, doctor, uninstall)
src/                           # Multi-agent installer & zero-dep CDP/Playwright DOM runner
scripts/                       # `build-adapters.mjs` & `verify-adapters.mjs`
dist/                          # Generated cross-agent adapters & `claude-skill.zip` (DO NOT hand-edit)
tests/                         # `node:test` suite & synthetic fixtures
```

## Non-Negotiable Invariants

1. **Zero Runtime Dependencies:** Never add packages to `"dependencies"` in `package.json`. Node.js `>= 20` built-ins only.
2. **Redaction-First Security:** Secret spans MUST be redacted before any downstream bucket, formatter, baseline, or SARIF serializer inspects a line.
3. **Zero Machine-Path Leaks:** Never hardcode absolute user-profile or home-directory paths anywhere in the repo. Use `<SKILL_DIR>`, repo-relative paths, or `os.tmpdir()`.
4. **Single-Source Adapter Sync:** After any edit to `skills/prodseal/`, run `node scripts/build-adapters.mjs` and commit the updated `dist/` artifacts.
5. **Deterministic Cross-OS Output:** All directory walks, findings, SARIF entries, and `dist/claude-skill.zip` entries must be lexicographically sorted and LF-normalized so Linux, macOS, and Windows produce identical bytes.
6. **Anti-Gaming:** Never add `.skip`, weaken assertions, or suppress real findings to turn a check green.

## Verification Gates (Run Before Every Commit / PR)

```bash
node scripts/build-adapters.mjs
node scripts/verify-adapters.mjs --check
node --test
node bin/cli.mjs scan . --fail-on any
npm pack --dry-run
```

All five commands must exit `0` before declaring work complete.
