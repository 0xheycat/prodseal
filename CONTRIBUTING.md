# Contributing to `prodseal`

Thank you for helping make `prodseal` sharper, safer, and more portable across every codebase and AI coding agent.

## Core Engineering Laws (Non-Negotiable)

Every pull request must uphold the same standards `prodseal` enforces on other repositories:

1. **Zero Runtime Dependencies:** `package.json` `"dependencies"` MUST remain empty (`{}` or omitted). Use Node.js `>= 20` built-in modules (`node:fs`, `node:path`, `node:zlib`, `node:test`, `node:crypto`, etc.) only.
2. **Single Source of Truth:** Edit the canonical skill under `skills/prodseal/` (`SKILL.md`, `references/*.md`, `scripts/*`, `templates/*`). Never hand-edit generated files under `dist/`. Regenerate adapters with `node scripts/build-adapters.mjs` and verify zero drift with `node scripts/verify-adapters.mjs --check`.
3. **Redaction-First Security Invariant:** Scanner code MUST redact secret spans before any downstream rule bucket, formatter, baseline JSON, or SARIF output sees the line. Never add a rule or output path that can echo raw secrets. See [SECURITY.md](./SECURITY.md).
4. **Zero Hardcoded Machine Paths:** Never commit absolute user-profile paths (Windows drive-letter user folders or POSIX home directory paths) anywhere in source, docs, tests, or fixtures.
5. **Fixture-Backed Tests & Anti-Gaming:**
   - Every new scanner rule, DOM probe check, or installer target MUST include both a positive detection test and a false-positive regression test under `tests/`.
   - Never add `.skip`, `.only`, weakened assertions, or gate suppressions to make checks pass.
   - `prodseal` must always pass its own strict self-scan (`node bin/cli.mjs scan . --fail-on any`) with **zero** findings.

## Local Development Workflow

Requirements: **Node.js `>= 20`** and Git.

```bash
# 1. Clone and inspect
git clone https://github.com/0xheycat/prodseal.git
cd prodseal

# 2. Rebuild compiled cross-agent adapters & dist/claude-skill.zip after editing skills/prodseal/
node scripts/build-adapters.mjs

# 3. Run the full verification gate suite (mirrors CI)
node scripts/verify-adapters.mjs --check
node --test
node bin/cli.mjs scan . --fail-on any
npm pack --dry-run
```

## Adding or Updating a Scanner Rule

1. Define the rule metadata in `skills/prodseal/scripts/rules-catalog.mjs` with `{ id, bucket, severity, pillar, title, owasp, cwe, wcag, remediation }`.
2. Wire matching logic in `skills/prodseal/scripts/preflight-scan.mjs`, ensuring comment/string awareness and pre-bucket secret redaction.
3. Add synthetic test fixtures in `tests/fixtures/` (use obviously fake/synthetic tokens that never match real credentials) and unit assertions in `tests/`.
4. Document the rule or domain guidance in the matching playbook under `skills/prodseal/references/` if it introduces a new audit check.
5. Run `node scripts/build-adapters.mjs` so compiled web/IDE adapters stay synchronized.

## Platform Budgets Enforced by CI

`node scripts/verify-adapters.mjs --check` enforces:
- `skills/prodseal/SKILL.md`: `name` matches `^[a-z0-9-]+$` (`<= 64` chars) and `description` is `<= 1024` chars (`agentskills.io` spec).
- `dist/chatgpt-project-instructions.md`: `<= 7,800` chars (below ChatGPT's 8,000-char limit).
- All workspace rule adapters under `dist/adapters/`: `<= 24,000` bytes.
- `dist/claude-skill.zip`: deterministic cross-OS archive with mandatory top-level `prodseal/` directory prefix.
- Manifest versions synchronized across `package.json`, `plugin.json`, `.claude-plugin/plugin.json`, `.claude-plugin/marketplace.json`, and `gemini-extension.json`.
- **No root `GEMINI.md`:** keep contributor instructions in `AGENTS.md` so Gemini CLI extension installs preserve progressive skill loading without eager turn bloat.

## Pull Request Checklist

- [ ] Changes are scoped, minimal, and follow zero-dependency constraints.
- [ ] `node scripts/build-adapters.mjs` run and `dist/` changes committed (if `skills/prodseal/` changed).
- [ ] `node scripts/verify-adapters.mjs --check` exits `0`.
- [ ] `node --test` exits `0` with new positive and negative tests for every behavioral change.
- [ ] `node bin/cli.mjs scan . --fail-on any` exits `0` (zero findings).
- [ ] `npm pack --dry-run` includes only allowlisted distribution files.

By contributing, you agree that your contributions will be licensed under the [MIT License](./LICENSE) and adhere to our [Code of Conduct](./CODE_OF_CONDUCT.md).
