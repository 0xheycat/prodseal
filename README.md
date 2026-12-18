<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="./assets/banner-dark.svg">
  <source media="(prefers-color-scheme: light)" srcset="./assets/banner-light.svg">
  <img alt="ProdSeal: Deterministic codebase preflight & universal multi-agent production hardening" src="./assets/banner-dark.svg" width="100%">
</picture>

<br/>

[![Release](https://img.shields.io/github/v/release/0xheycat/prodseal?style=flat-square&color=10B981&logo=github)](https://github.com/0xheycat/prodseal/releases/latest)
[![npm](https://img.shields.io/npm/v/prodseal?style=flat-square&color=10B981&logo=npm)](https://www.npmjs.com/package/prodseal)
[![Rules](https://img.shields.io/badge/deterministic_rules-96-10B981?style=flat-square)](#deep-security--anti-shallow-audit-engine)
[![Zero Dependencies](https://img.shields.io/badge/dependencies-0-10B981?style=flat-square)](./package.json)
[![Node.js >=20](https://img.shields.io/badge/node-%3E%3D20-09090B?style=flat-square&logo=node.js&logoColor=white)](./package.json)
[![SARIF 2.1.0](https://img.shields.io/badge/SARIF-2.1.0-09090B?style=flat-square)](#github-actions-sarif--baseline-ratcheting)
[![License: MIT](https://img.shields.io/badge/license-MIT-09090B?style=flat-square)](./LICENSE)

<br/>

**Evidence-led production readiness scanner and universal AI agent security-hardening skill.**<br/>
Combines a **96-rule zero-dependency static engine**, **headless CDP DOM & runtime security metrology**, and an **Anti-Shallow Cross-Codebase Audit Protocol** across Web, API, Database, Financial/Web3 Ledger, AI/MCP, CLI, Mobile, and Infra stacks.

<br/>

[Quickstart](#60-second-quickstart) · [Deep Security Audit](#deep-security--anti-shallow-audit-engine) · [Agent Setup Matrix](#works-everywhere--per-agent-setup) · [Live Demo](#terminal-receipt--audit-showcase) · [Architecture](#architecture) · [Playbooks](#domain-playbooks--standards-mapping) · [CI & SARIF](#github-actions-sarif--baseline-ratcheting) · [CLI Reference](#cli-reference)

<br/>

<p>
  <a href="#agent-antigravity" title="Google Antigravity"><img src="./assets/agents/antigravity.svg" width="30" height="30" alt="Google Antigravity" /></a>&nbsp;
  <a href="#agent-claude-code" title="Claude Code"><img src="./assets/agents/claude-code.svg" width="30" height="30" alt="Claude Code" /></a>&nbsp;
  <a href="#agent-claude" title="Claude.ai & Projects"><img src="./assets/agents/claude.svg" width="30" height="30" alt="Claude.ai" /></a>&nbsp;
  <a href="#agent-chatgpt" title="ChatGPT Projects & Custom GPTs"><img src="./assets/agents/chatgpt.svg" width="30" height="30" alt="ChatGPT" /></a>&nbsp;
  <a href="#agent-codex" title="OpenAI Codex CLI"><img src="./assets/agents/codex.svg" width="30" height="30" alt="OpenAI Codex CLI" /></a>&nbsp;
  <a href="#agent-cursor" title="Cursor"><img src="./assets/agents/cursor.svg" width="30" height="30" alt="Cursor" /></a>&nbsp;
  <a href="#agent-copilot" title="GitHub Copilot"><img src="./assets/agents/copilot.svg" width="30" height="30" alt="GitHub Copilot" /></a>&nbsp;
  <a href="#agent-gemini" title="Gemini CLI"><img src="./assets/agents/gemini-cli.svg" width="30" height="30" alt="Gemini CLI" /></a>&nbsp;
  <a href="#agent-windsurf" title="Windsurf (Cascade)"><img src="./assets/agents/windsurf.svg" width="30" height="30" alt="Windsurf" /></a>&nbsp;
  <a href="#agent-cline" title="Cline"><img src="./assets/agents/cline.svg" width="30" height="30" alt="Cline" /></a>&nbsp;
  <a href="#agent-roo" title="Roo Code"><img src="./assets/agents/roo-code.svg" width="30" height="30" alt="Roo Code" /></a>&nbsp;
  <a href="#agent-opencode" title="OpenCode"><img src="./assets/agents/opencode.svg" width="30" height="30" alt="OpenCode" /></a>&nbsp;
  <a href="#agent-continue" title="Continue"><img src="./assets/agents/continue.svg" width="30" height="30" alt="Continue" /></a>&nbsp;
  <a href="#agent-aider" title="Aider"><img src="./assets/agents/aider.svg" width="30" height="30" alt="Aider" /></a>&nbsp;
  <a href="#agent-github-actions" title="GitHub Actions CI"><img src="./assets/agents/github-actions.svg" width="30" height="30" alt="GitHub Actions" /></a>
</p>

<sub>Click any platform icon above to jump straight to its installation and activation guide.</sub>

<br/><br/>

<a href="https://github.com/0xheycat/prodseal/releases/download/v1.2.0/prodseal-v1.2-launch.mp4" title="Watch Full HD 1080p Launch Film with Sound (MP4)">
  <picture>
    <source type="image/webp" srcset="./assets/demo.webp">
    <img src="./assets/demo.gif" alt="ProdSeal v1.2.0 launch film: 96-rule preflight scan, cross-layer A->B->C exploit X-Ray, headless CDP DOM audit, 15 official AI agent platforms, and 59/100 BLOCKED to 97/100 SHIP READY remediation" width="880" />
  </picture>
</a>

<br/>

<sub>🎬 <a href="https://github.com/0xheycat/prodseal/releases/download/v1.2.0/prodseal-v1.2-launch.mp4"><strong>Watch / Download Full HD 1080p Launch Film with Sound (MP4)</strong></a></sub>

</div>

---

## Why ProdSeal?

Linters catch syntax issues while missing broken object-level authorization, client-trusted ledger mutations, and cross-file exploit chains. Conversely, ad-hoc AI reviews sound confident while skimming one file per directory, missing leaked secrets, skipping broken suites, or inventing unverified findings. Modern autonomous offensive agents exploit those exact cross-layer gaps.

**ProdSeal separates deterministic proof from deep adversarial reasoning:**

1. **Zero-dependency deterministic engine (`node:*` built-ins only):** Runs **96 static rules** (`32` redaction-first secret patterns + polyglot sinks), anti-gaming gate checks, headless CDP DOM & security probes (`320px → 1920px`), and a hard-capped `0–100` 5-pillar scorer with `0` third-party runtime dependencies.
2. **Anti-Shallow Cross-Codebase Audit Protocol:** Forces AI agents to inventory **100% of mutating & private-read/export entrypoints**, check cross-layer parity (`Client ↔ DTO ↔ ORM ↔ DB`), synthesize multi-step `A → B → C` exploit chains, and pass an independent **4th Adversarial Challenger** refute pass before reporting `P0`/`P1` findings.
3. **One canonical skill, 15 agent & CI surfaces:** A single source of truth ([`skills/prodseal/`](./skills/prodseal/SKILL.md)) compiles deterministically into native plugins, workspace skills, IDE rules, ChatGPT/Claude project bundles, and a single-pass GitHub Action—verified against drift in CI.

---

## 60-Second Quickstart

```bash
# 1. Run instant 96-rule deterministic preflight & readiness scoring (zero install, zero runtime deps)
npx prodseal@latest scan .

# 2. Install ProdSeal into your active AI coding agents (auto-detects or pass --target)
npx prodseal@latest init

# 3. Probe a live web app for layout overflow, WCAG 2.2 AA contrast, occlusion & security signals
npx prodseal@latest dom-audit http://localhost:3000 --viewport all

# 4. Or install across 35+ agent targets via the open Agent Skills CLI
npx skills add 0xheycat/prodseal
```

Keep adapters synchronized, score CI gates deterministically, or clean up non-destructively:

```bash
npx prodseal@latest score --scan preflight.json --gates ci-gates.json
npx prodseal@latest doctor --check-drift
npx prodseal@latest update
npx prodseal@latest uninstall
```

---

## Deep Security & Anti-Shallow Audit Engine

Upgraded in **`v1.2.0`** to defeat superficial AI reviews and harden full-stack + ledger systems against autonomous hacking agents.

### 1. 96 Deterministic Static Rules Across 7 Buckets ([`rules-catalog.mjs`](./skills/prodseal/scripts/rules-catalog.mjs))

Every match runs through a linear `O(n)` scanner with **Redaction-First secret scrubbing** (`[REDACTED:<rule-id>]` before any formatter, baseline, or SARIF serializer touches the line) and a `> 1500`-char minified-bundle guard (`~30ms` on 270 KB single-line bundles, immune to ReDoS):

| Audit Bucket | Rules | Severity Split | What the Deterministic Scanner Catches |
| :--- | :---: | :---: | :--- |
| **`secrets_and_env`** | **36** | `35 P0` · `1 P1` | `32` token patterns (OpenRouter, OpenAI, Anthropic, AWS, GCP, Stripe, GitHub, Telegram, Discord webhook, Cloudflare, DigitalOcean, Vault/Age, PEM private keys, context-gated hex private keys), `NEXT_PUBLIC_*`/`VITE_*` secret leaks, missing `.gitignore` entries, unignored runtime `uploads/` |
| **`security_sinks`** | **30** | `15 P0` · `13 P1` · `2 P2` | JWT `alg: none` & `jwt.decode` verification bypass, SQLi / NoSQL operator & `$where` injection, XXE, SSTI, polyglot unsafe deserialization (Java/C#/PHP/Ruby/Python/JS), prototype pollution & mass assignment, `timingSafeEqual` missing byte-length guard, PHP `==` loose hash comparison, CORS credentials origin reflection (`P0`) vs `wildcard-cors` (`P2`), `postMessage(..., '*')`, CSP `unsafe-eval`/wildcard, external `<script>` missing SRI, `curl\|sh`, fixed `/tmp` paths, stack-agnostic ledger/contract safety traps, GitHub Actions `${{ }}` shell interpolation & unpinned SHAs, `:latest`/root Dockerfiles, public Terraform IaC |
| **`gate_bypasses`** | **8** | `6 P1` · `2 P2` | Test skips (`.skip`, `xit`, `pytest.mark.skip`, `#[ignore]`), `@ts-ignore`/`eslint-disable`, `ignoreBuildErrors`/`ignoreDuringBuilds`, mutating `lint --fix`, swallowed empty `catch {}` blocks |
| **`placeholders_and_slop`** | **8** | `4 P1` · `4 P2` | Blocking `TODO`/`FIXME` stubs, placeholder copy/lorem ipsum, `NotImplementedError`/panic stubs, stray debug `console.log`/`print` noise |
| **`ui_css_traps`** | **6** | `5 P2` · `1 P3` | Horizontal overflow traps (`w-screen`), overlay/drawer CSS specificity & footer clipping traps, sub-10pt XAML fonts, destructive default-checked boxes, raw `MessageBox` modals |
| **`architecture_hygiene`** | **6** | `1 P0` · `1 P1` · `3 P2` · `1 P3` | Zod `.partial()` default/refine injection, hardcoded staging origins, missing/drifted lockfiles, monorepo `testInventory` blind spots |
| **`oversized_assets`** | **2** | `1 P2` · `1 P3` | Unoptimized oversized media/binary payloads shipped into application bundles |

> **Polyglot & Platform Discovery:** Automatically discovers `.ts/.tsx/.js/.jsx/.mjs/.cjs`, `.py`, `.go`, `.rs`, `.java/.kt`, `.cs/.xaml`, `.php`, `.rb`, `.sol`, `.vy`, `.move`, `.graphql/.gql`, `.proto`, `.tf/.hcl`, `.sql`, `AndroidManifest.xml`, and `Info.plist`.

### 2. Anti-Shallow Cross-Codebase Audit Protocol ([`SKILL.md`](./skills/prodseal/SKILL.md))

Static regexes alone cannot uncover multi-file logic bugs. ProdSeal enforces **8 anti-shallow audit mechanisms** whenever an AI agent audits your codebase:

1. **100% Mutating & Private-Read/Export Entrypoint Inventory:** Enumerates *every* HTTP route, Server Action, RPC/tRPC/GraphQL resolver, webhook handler, queue consumer, cron, CLI command, and private-read/export endpoint—never sampling "representative files".
2. **Cross-Layer Contract Parity:** Diffs shapes, types, enums, nullability, currency units, and validation rules end-to-end across `Client Form / Fetch ↔ API DTO ↔ ORM / Validator ↔ Database Schema`.
3. **Invariant & Alternative-Entrypoint Sweep:** For any protected state transition (balance, role, coupon, entitlement, seat count), hunts for *alternate* writers (retries, refunds, batch imports, cron jobs, callbacks) that bypass the primary guard.
4. **Single-Class Sibling Sweep:** When one bug class is confirmed anywhere (e.g., missing tenant `WHERE` scope or missing idempotency key), sweeps 100% of sibling endpoints across the entire codebase before advancing.
5. **Compositional `A → B → C` Attack-Chain Synthesis:** Connects low/medium issues into full exploit chains (e.g., *Open Redirect/CORS + Token Leakage + Missing State Guard → Account Takeover* or *HTTP-200 Soft Error + Stale Retry → Double Credit*).
6. **4th Read-Only Subagent Role — Adversarial Challenger:** Independently attempts to refute speculative claims *and* construct concrete attack chains against components the primary auditor marked "safe".
7. **Deterministic Control-Test Proof Gate:** Every `P0`/`P1` finding requires verified `path:line` evidence and a deterministic exploit trace; vague `"could/might/possibly"` speculation is **always rejected**, paired with `triagedSafe` rationales (`>= 8` chars) in `score-audit`.
8. **Negative-Space Coverage Ledger:** Logs every audited entrypoint, skipped file, external dependency assumption, and runtime surface in Section 1.5 of [`audit-report-template.md`](./skills/prodseal/templates/audit-report-template.md).

### 3. Universal Stack- & Chain-Agnostic Ledger Invariants + Autonomous Agent Defense

The 5th progressive playbook—[`security-chains-and-ledger-invariants.md`](./skills/prodseal/references/security-chains-and-ledger-invariants.md)—is deliberately **100% stack- and chain-agnostic** (applicable equally to PostgreSQL double-entry ledgers, fiat webhooks, EVM `.sol`/`.vy`, Rust/Account VMs, Move `.move`, CosmWasm, and custom state machines):

- **10 Universal Ledger & Financial Invariants:** Precision/directional rounding (round down payouts, round up debt), double-entry conservation of value, Checks-Effects-Interactions & cross-step TOCTOU locks, domain-separated signer & role authorization, replay/nonce/chain-ID uniqueness, stale-oracle & explicit slippage bounds, signature malleability/zero-address rejection, bounded-loop DoS limits, timelocked governance upgrades, and client-side signing parity.
- **Autonomous AI Hacking-Agent & MCP Defenses** ([`ai-agents-cli-native.md`](./skills/prodseal/references/ai-agents-cli-native.md)): Indirect prompt-injection kill chains across RAG/tool outputs, zero-secret system prompts, Skill/MCP dropper checks (`npx -y` / `uvx` / `postinstall`), `FROZEN_PATHS` self-edit deny-lists, isolated read-only vs mutating execution lanes, strict step/token/abort bounds, and live headless CDP `dom-audit` `securitySignals` (`mixedContentUrls`, `externalScriptsMissingSri`, `passwordInputsMissingAutocomplete`, `ariaHiddenFocusable`, `nonSemanticClickables`).

---

## Works Everywhere — Per-Agent Setup

ProdSeal compiles its single canonical source ([`skills/prodseal/`](./skills/prodseal/SKILL.md)) into native formats for **15 AI coding platforms and CI providers**, strictly honoring each tool's schema, frontmatter, path layout, and byte/character ceiling.

### At-a-Glance Compatibility Matrix

| Platform | Target / Artifacts | One-Line Install or Activation |
| :--- | :--- | :--- |
| <img src="./assets/agents/antigravity.svg" width="20" height="20" align="absmiddle" alt="Google Antigravity" /> [**Google Antigravity**](#agent-antigravity) | `plugin.json` · `.agents/skills/prodseal/` · `~/.gemini/config/skills/prodseal/` | `npx prodseal init --target antigravity` |
| <img src="./assets/agents/claude-code.svg" width="20" height="20" align="absmiddle" alt="Claude Code" /> [**Claude Code**](#agent-claude-code) | `.claude-plugin/{plugin,marketplace}.json` · `.claude/skills/prodseal/` | `/plugin marketplace add 0xheycat/prodseal` then `/plugin install prodseal` |
| <img src="./assets/agents/claude.svg" width="20" height="20" align="absmiddle" alt="Claude.ai" /> [**Claude.ai & Projects**](#agent-claude) | [`dist/claude-skill.zip`](https://github.com/0xheycat/prodseal/releases/latest) · [`dist/claude-project-instructions.md`](./dist/claude-project-instructions.md) | Upload `claude-skill.zip` in **Settings → Capabilities → Skills** |
| <img src="./assets/agents/chatgpt.svg" width="20" height="20" align="absmiddle" alt="ChatGPT" /> [**ChatGPT Projects & GPTs**](#agent-chatgpt) | [`dist/chatgpt-project-instructions.md`](./dist/chatgpt-project-instructions.md) (`<= 7.8k` chars)<br/>[`dist/chatgpt-knowledge-playbooks.md`](./dist/chatgpt-knowledge-playbooks.md) | Paste project instructions + upload playbooks & repo `.zip` |
| <img src="./assets/agents/codex.svg" width="20" height="20" align="absmiddle" alt="OpenAI Codex CLI" /> [**OpenAI Codex CLI**](#agent-codex) | `.codex/skills/prodseal/` · `~/.codex/skills/prodseal/` · `AGENTS.md` | `npx prodseal init --target codex` *(or `npx skills add 0xheycat/prodseal`)* |
| <img src="./assets/agents/cursor.svg" width="20" height="20" align="absmiddle" alt="Cursor" /> [**Cursor**](#agent-cursor) | `.cursor/rules/prodseal.mdc` (`< 24 KB`) · `.cursor/skills/prodseal/` | `npx prodseal init --target cursor` → invoke `@prodseal` |
| <img src="./assets/agents/copilot.svg" width="20" height="20" align="absmiddle" alt="GitHub Copilot" /> [**GitHub Copilot**](#agent-copilot) | `.github/prompts/prodseal.prompt.md` · `.github/skills/prodseal/` | `npx prodseal init --target copilot` → run `/prodseal` |
| <img src="./assets/agents/gemini-cli.svg" width="20" height="20" align="absmiddle" alt="Gemini CLI" /> [**Gemini CLI**](#agent-gemini) | `gemini-extension.json` · `.gemini/skills/prodseal/` *(zero root `GEMINI.md` bloat)* | `gemini extensions install https://github.com/0xheycat/prodseal` |
| <img src="./assets/agents/windsurf.svg" width="20" height="20" align="absmiddle" alt="Windsurf" /> [**Windsurf (Cascade)**](#agent-windsurf) | `.windsurf/rules/prodseal.md` (`model_decision`) · `.windsurf/skills/prodseal/` | `npx prodseal init --target windsurf` → invoke `@prodseal` |
| <img src="./assets/agents/cline.svg" width="20" height="20" align="absmiddle" alt="Cline" /> [**Cline**](#agent-cline) | `.clinerules/prodseal.md` (non-destructive) · `.cline/skills/prodseal/` | `npx prodseal init --target cline` |
| <img src="./assets/agents/roo-code.svg" width="20" height="20" align="absmiddle" alt="Roo Code" /> [**Roo Code**](#agent-roo) | `.roo/rules/prodseal.md` · `.roo/skills/prodseal/` | `npx prodseal init --target roo` |
| <img src="./assets/agents/opencode.svg" width="20" height="20" align="absmiddle" alt="OpenCode" /> [**OpenCode**](#agent-opencode) | `.opencode/skills/prodseal/` · `~/.config/opencode/skills/prodseal/` | `npx prodseal init --target opencode` |
| <img src="./assets/agents/continue.svg" width="20" height="20" align="absmiddle" alt="Continue" /> [**Continue**](#agent-continue) | `.continue/rules/prodseal.md` · `.agents/skills/prodseal/` | `npx prodseal init --target continue` |
| <img src="./assets/agents/aider.svg" width="20" height="20" align="absmiddle" alt="Aider" /> [**Aider**](#agent-aider) | `.agents/skills/prodseal/` · `.aider.conf.yml` bounded block | `npx prodseal init --target aider --with-instructions` |
| <img src="./assets/agents/github-actions.svg" width="20" height="20" align="absmiddle" alt="GitHub Actions" /> [**GitHub Actions CI**](#agent-github-actions) | Root [`action.yml`](./action.yml) (`SARIF 2.1.0` + `GITHUB_STEP_SUMMARY`) | `uses: 0xheycat/prodseal@v1` |

---

### Step-by-Step Per-Agent Installation & Activation

<a id="agent-antigravity"></a>
<details open>
<summary><img src="./assets/agents/antigravity.svg" width="20" height="20" align="absmiddle" alt="Google Antigravity" /> <strong>Google Antigravity</strong> — Native Plugin &amp; Workspace / Global Skill</summary>

1. **Workspace or Global CLI Install:**
   ```bash
   # Install into current repository (.agents/skills/prodseal/)
   npx prodseal@latest init --target antigravity

   # Or install globally across all projects (~/.gemini/config/skills/prodseal/)
   npx prodseal@latest init --target antigravity --global

   # Optional: append bounded <!-- prodseal:start --> block into AGENTS.md
   npx prodseal@latest init --target antigravity --with-instructions
   ```
2. **Or Load Directly as Native Plugin:** Open this repository as a local Antigravity plugin via root [`plugin.json`](./plugin.json) (includes 3 pre-configured `suggestedPrompts` and the official verification seal icon).
3. **Activate in Chat:** Ask Antigravity *"Run a full ProdSeal audit (`P0 -> P3`) on this project and remediate any blockers."*

</details>

<a id="agent-claude-code"></a>
<details open>
<summary><img src="./assets/agents/claude-code.svg" width="20" height="20" align="absmiddle" alt="Claude Code" /> <strong>Claude Code (CLI &amp; IDE)</strong> — Marketplace Plugin or Skill Install</summary>

1. **Recommended — Native Claude Code Plugin Marketplace:**
   ```text
   /plugin marketplace add 0xheycat/prodseal
   /plugin install prodseal
   ```
2. **Or Install Directly via CLI into Workspace / User Home:**
   ```bash
   # Workspace install -> .claude/skills/prodseal/
   npx prodseal@latest init --target claude

   # User-wide install -> ~/.claude/skills/prodseal/ + bounded CLAUDE.md pointer
   npx prodseal@latest init --target claude --global --with-instructions
   ```
3. **Activate:** Run `/prodseal` inside Claude Code or ask Claude to audit and harden the current repository.

</details>

<a id="agent-claude"></a>
<details open>
<summary><img src="./assets/agents/claude.svg" width="20" height="20" align="absmiddle" alt="Claude.ai" /> <strong>Claude.ai (Web, Desktop &amp; Projects)</strong> — One-Click Skill ZIP or Project Bundle</summary>

1. **Claude Skills Upload (Recommended):**
   - Download **`claude-skill.zip`** from the [Latest GitHub Release](https://github.com/0xheycat/prodseal/releases/latest) (already packaged with the mandatory top-level `prodseal/` directory root).
   - Open Claude.ai → **Settings → Capabilities → Skills** → click **Upload skill** and select `claude-skill.zip`.
2. **Or Claude Projects Custom Instructions:**
   - Paste [`dist/claude-project-instructions.md`](./dist/claude-project-instructions.md) into **Project Instructions**.
   - Upload the 5 domain playbooks from [`skills/prodseal/references/`](./skills/prodseal/references/ui-ux-and-web.md) into **Project Knowledge** and attach your repository archive when auditing.

</details>

<a id="agent-chatgpt"></a>
<details>
<summary><img src="./assets/agents/chatgpt.svg" width="20" height="20" align="absmiddle" alt="ChatGPT" /> <strong>ChatGPT (Projects &amp; Custom GPTs)</strong> — Within 7,800-Char Budget + Code Interpreter</summary>

1. Open **ChatGPT Projects** or **Create a GPT → Configure**.
2. Copy the contents of [`dist/chatgpt-project-instructions.md`](./dist/chatgpt-project-instructions.md) (`7,395 / 7,800` chars) into **Instructions**.
3. Upload [`dist/chatgpt-knowledge-playbooks.md`](./dist/chatgpt-knowledge-playbooks.md) (and [`skills/prodseal/scripts/preflight-scan.mjs`](./skills/prodseal/scripts/preflight-scan.mjs) + [`score-audit.mjs`](./skills/prodseal/scripts/score-audit.mjs) if using Code Interpreter) as **Knowledge Files**.
4. Upload your codebase `.zip` and ask ChatGPT to execute a deterministic scan followed by the `P0 → P3` cross-codebase audit.

</details>

<a id="agent-codex"></a>
<details>
<summary><img src="./assets/agents/codex.svg" width="20" height="20" align="absmiddle" alt="OpenAI Codex CLI" /> <strong>OpenAI Codex CLI</strong> — <code>.codex/skills/prodseal/</code> or Agent Skills CLI</summary>

```bash
# Workspace install -> .codex/skills/prodseal/ (or add --global for ~/.codex/skills/prodseal/)
npx prodseal@latest init --target codex

# Optional: add bounded pointer into AGENTS.md
npx prodseal@latest init --target codex --with-instructions

# Alternative via open Agent Skills CLI:
npx skills add 0xheycat/prodseal
```
Invoke inside `codex`: *"Use $prodseal to run a preflight scan, deep security invariant check, and 4-wave remediation plan."*

</details>

<a id="agent-cursor"></a>
<details>
<summary><img src="./assets/agents/cursor.svg" width="20" height="20" align="absmiddle" alt="Cursor" /> <strong>Cursor</strong> — Agent-Requested <code>.mdc</code> Rule + Native Skill</summary>

```bash
# Installs .cursor/rules/prodseal.mdc (alwaysApply: false, < 24 KB) + .cursor/skills/prodseal/
npx prodseal@latest init --target cursor

# Lightweight rule-only mode (no copied reference playbooks):
npx prodseal@latest init --target cursor --rules-only

# Global skill install -> ~/.cursor/skills/prodseal/
npx prodseal@latest init --target cursor --global
```
Type `@prodseal` in Cursor Agent / Composer or let Cursor auto-attach it on production-readiness requests.

</details>

<a id="agent-copilot"></a>
<details>
<summary><img src="./assets/agents/copilot.svg" width="20" height="20" align="absmiddle" alt="GitHub Copilot" /> <strong>GitHub Copilot (VS Code &amp; Coding Agent)</strong> — Prompt File + <code>.github/skills/</code></summary>

```bash
# Installs .github/prompts/prodseal.prompt.md (agent: "agent") + .github/skills/prodseal/
npx prodseal@latest init --target copilot

# Optional: append bounded block to .github/copilot-instructions.md (never clobbers existing rules)
npx prodseal@latest init --target copilot --with-instructions

# Global user install -> ~/.copilot/skills/prodseal/
npx prodseal@latest init --target copilot --global
```
Open Copilot Chat in **Agent Mode** and run `/prodseal`.

</details>

<a id="agent-gemini"></a>
<details>
<summary><img src="./assets/agents/gemini-cli.svg" width="20" height="20" align="absmiddle" alt="Gemini CLI" /> <strong>Gemini CLI</strong> — Native Extension (Zero Eager Turn Bloat)</summary>

```bash
# Recommended: install directly as a Gemini CLI extension via gemini-extension.json
gemini extensions install https://github.com/0xheycat/prodseal

# Or install workspace/global skill directly:
npx prodseal@latest init --target gemini          # -> .gemini/skills/prodseal/
npx prodseal@latest init --target gemini --global # -> ~/.gemini/skills/prodseal/
```
*Note: ProdSeal intentionally omits a root `GEMINI.md` so the skill loads strictly on demand with zero idle token bloat.*

</details>

<a id="agent-windsurf"></a>
<details>
<summary><img src="./assets/agents/windsurf.svg" width="20" height="20" align="absmiddle" alt="Windsurf" /> <strong>Windsurf (Cascade)</strong> — <code>model_decision</code> Rule + Skill</summary>

```bash
# Installs .windsurf/rules/prodseal.md (trigger: model_decision) + .windsurf/skills/prodseal/
npx prodseal@latest init --target windsurf

# Global install -> ~/.codeium/windsurf/skills/prodseal/
npx prodseal@latest init --target windsurf --global
```
Mention `@prodseal` in Cascade or ask Windsurf to audit security, accessibility, and release gates.

</details>

<a id="agent-cline"></a>
<details>
<summary><img src="./assets/agents/cline.svg" width="20" height="20" align="absmiddle" alt="Cline" /> <strong>Cline</strong> — Non-Destructive Modular <code>.clinerules/</code></summary>

```bash
# Installs modular .clinerules/prodseal.md + .cline/skills/prodseal/
# (safely refuses to overwrite if a legacy file named .clinerules already exists)
npx prodseal@latest init --target cline

# Global install -> ~/.cline/skills/prodseal/
npx prodseal@latest init --target cline --global
```

</details>

<a id="agent-roo"></a>
<details>
<summary><img src="./assets/agents/roo-code.svg" width="20" height="20" align="absmiddle" alt="Roo Code" /> <strong>Roo Code</strong> — Modular <code>.roo/rules/</code> + Skill</summary>

```bash
# Installs .roo/rules/prodseal.md + .roo/skills/prodseal/
npx prodseal@latest init --target roo

# Global install -> ~/.roo/skills/prodseal/
npx prodseal@latest init --target roo --global
```

</details>

<a id="agent-opencode"></a>
<details>
<summary><img src="./assets/agents/opencode.svg" width="20" height="20" align="absmiddle" alt="OpenCode" /> <strong>OpenCode</strong> — Workspace or <code>~/.config/opencode/</code> Skill</summary>

```bash
# Workspace install -> .opencode/skills/prodseal/ (+ optional AGENTS.md block)
npx prodseal@latest init --target opencode --with-instructions

# Global install -> ~/.config/opencode/skills/prodseal/
npx prodseal@latest init --target opencode --global
```

</details>

<a id="agent-continue"></a>
<details>
<summary><img src="./assets/agents/continue.svg" width="20" height="20" align="absmiddle" alt="Continue" /> <strong>Continue</strong> — Workspace Rule + Shared Agent Skill</summary>

```bash
# Installs .continue/rules/prodseal.md + .agents/skills/prodseal/
npx prodseal@latest init --target continue

# Global install -> ~/.continue/skills/prodseal/
npx prodseal@latest init --target continue --global
```

</details>

<a id="agent-aider"></a>
<details>
<summary><img src="./assets/agents/aider.svg" width="20" height="20" align="absmiddle" alt="Aider" /> <strong>Aider</strong> — Non-Destructive <code>.aider.conf.yml</code> or CLI Read Flag</summary>

```bash
# Installs .agents/skills/prodseal/ + appends # prodseal:start bounded read entry in .aider.conf.yml
npx prodseal@latest init --target aider --with-instructions

# Or run Aider directly against the installed skill without touching config:
npx prodseal@latest init --target aider
aider --read .agents/skills/prodseal/SKILL.md
```

</details>

<a id="agent-github-actions"></a>
<details>
<summary><img src="./assets/agents/github-actions.svg" width="20" height="20" align="absmiddle" alt="GitHub Actions" /> <strong>GitHub Actions &amp; Universal CI</strong> — Single-Pass SARIF 2.1.0 Gate</summary>

Add `.github/workflows/prodseal.yml` to scan pull requests in a single fast pass (~3x faster than multi-pass scans) and upload findings straight to **GitHub Security → Code Scanning**:

```yaml
- name: Run ProdSeal Preflight Scan
  id: prodseal
  uses: 0xheycat/prodseal@v1
  with:
    path: "."
    fail-on: "p0"
    sarif-file: "prodseal.sarif"
    summary: "true"
```
See [GitHub Actions, SARIF & Baseline Ratcheting](#github-actions-sarif--baseline-ratcheting) below for the complete workflow and non-GitHub CI commands.

</details>

> **Zero-Clobber & Lifecycle Guarantee:** `npx prodseal init` and `npx prodseal update` never overwrite user-authored `AGENTS.md`, `CLAUDE.md`, `GEMINI.md`, `.aider.conf.yml`, or `.github/copilot-instructions.md`. Passing `--with-instructions` modifies only a delimited `<!-- prodseal:start --> ... <!-- prodseal:end -->` pointer block, while `npx prodseal doctor --check-drift` detects stale or modified adapters across all targets and `npx prodseal uninstall` removes them cleanly.

---

## Terminal Receipt & Audit Showcase

### 1. Deterministic Preflight Receipt (`v1.2.0`)

```text
$ npx prodseal scan . --fail-on p0

prodseal v1.2.0  •  deterministic preflight scanner (0 runtime deps)
Target:    acme-commerce-app (184 files scanned in 42ms)
Stacks:    Next.js 15, Hono API, Prisma + PostgreSQL, Stripe, Vercel AI SDK, Solidity Vault
Playbooks: ui-ux-and-web, backend-data-commerce, ai-agents-cli-native, infra-ci-supply-chain, security-chains-and-ledger-invariants

FINDINGS BY SEVERITY
  P0  CRITICAL   3   (release blocked)
  P1  HIGH       3
  P2  MEDIUM     4
  P3  LOW        2

  [P0] secrets_and_env  (SEC-004 | OWASP A02 | CWE-798)
       src/lib/billing/webhook.ts:14
       Hardcoded webhook signing secret detected: const secret = "[REDACTED:stripe-webhook-secret]"
       Fix: Move secret to server environment variable and rotate compromised key immediately.

  [P0] security_sinks   (SINK-024 | OWASP A05 | CWE-942)
       src/server/middleware/cors.ts:19
       CORS configuration reflects untrusted request Origin alongside Access-Control-Allow-Credentials: true.
       Fix: Validate Origin against an explicit server-side allowlist before echoing CORS headers.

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
  Security & Data            8 / 25
  Domain Excellence         12 / 25
  ──────────────────────────────────
  TOTAL                     59 / 100   VERDICT: BLOCKED (3 P0 release blockers)

Exit code: 1 (--fail-on p0 triggered)
```

### 2. Sample `P0 → P3` Evidence-Led Audit & 4-Wave Remediation

<details open>
<summary><strong>Expand Full P0–P3 Audit Report, Challenger Receipt &amp; Stop-Hook Score Progression (<code>59/100 BLOCKED</code> → <code>97/100 SHIP READY</code>)</strong></summary>

<br/>

#### Key Findings Audited Across Layers (Verified by Architect + Security + UI/AI + Adversarial Challenger)

| ID | Sev | Location | Root Cause & Deterministic Exploit Trace | Remediation Wave |
| :--- | :---: | :--- | :--- | :---: |
| `P0-01` | **P0** | `src/app/api/checkout/route.ts#L42-L58` | Checkout handler trusts `unitAmount` from client JSON body instead of loading canonical SKU pricing in PostgreSQL (Cross-Layer Parity violation; OWASP A04 / A01). | Wave 1 |
| `P0-02` | **P0** | `src/server/middleware/cors.ts#L19` | CORS middleware reflects arbitrary `Origin` header with `credentials: true` (`SINK-024`), allowing any malicious domain to read `/api/me/session` tokens. | Wave 1 |
| `P0-03` | **P0** | `src/agents/support-loop.ts#L19-L46` | Tool-calling loop lacks `maxSteps`, token budget cap, `AbortSignal.timeout`, and `FROZEN_PATHS` guard against prompt-injected tool calls (OWASP LLM06 / LLM10). | Wave 1 |
| `P0-04` | **P0** | `src/lib/billing/webhook.ts#L14` | Hardcoded signing secret `[REDACTED:stripe-webhook-secret]` + missing `crypto.timingSafeEqual` length pre-check and raw-body HMAC check. | Wave 1 |
| `P1-01` | **P1** | `src/components/PricingGrid.tsx#L41-L67` | `375px` CDP probe measured `div.pricing-grid` overflowing by `+68px` (`min-w-0` missing), `ariaHiddenFocusable: 1`, and `36x36px` icon CTA failing WCAG 2.2 AA `2.5.8` (`>= 44x44px`). | Wave 2 |
| `P1-02` | **P1** | `src/api/orders/sync.ts#L88-L94` | Empty `catch {}` suppresses failed ledger debit writes; lacks unique transactional idempotency key on concurrent retries (`TOCTOU` double credit). | Wave 2 |
| `P2-01` | **P2** | `src/lib/dto/order.ts#L12-L54` | Drifted Zod order schemas across client and server; raw `PrismaClientKnownRequestError` serialized into HTTP `500` responses. | Wave 3 |
| `P3-01` | **P3** | `src/app/layout.tsx#L22` | Missing OpenGraph image dimensions and `prefers-reduced-motion` guard on hero transitions. | Wave 4 |

#### 4-Wave Surgical Remediation & Stop-Hook CI Receipt

| Wave | Scope | Verification Command | Result |
| :--- | :--- | :--- | :---: |
| **Wave 1** | Server-side SKU price lookup, CORS origin allowlist, `timingSafeEqual` + raw-body HMAC, secret rotation, `maxSteps: 8` + `FROZEN_PATHS` + `AbortSignal.timeout(20_000)` | `npx prodseal scan . --fail-on p0` | `0 P0` (`exit 0`) |
| **Wave 2** | Atomic DB `$transaction` + unique idempotency key, flex `min-w-0`, `44x44px` tap targets, `ariaHiddenFocusable` fix | `npx prodseal dom-audit http://localhost:3000 --viewport all` | `0 overflow, 0 a11y/security signals` |
| **Wave 3** | Shared Zod contract in `packages/contracts`, sanitized RFC 9457 error boundary | `npm run typecheck && npm test` | `142/142 passed` |
| **Wave 4** | OG metadata polish, reduced-motion media guard, Adversarial Challenger & Stop-Hook re-score | `npx prodseal score --scan preflight.json --gates ci-gates.json` | **`97/100 (SHIP READY)`** |

</details>

---

## Architecture

ProdSeal runs a deterministic-first pipeline where automated scanners and headless CDP probes establish ground truth before progressive capability playbooks execute, closing with an Adversarial Challenger refute pass and strict Stop-Hook re-verification.

```mermaid
flowchart LR
  Repo["Target Codebase"] --> P0["Phase 0: 96-Rule Preflight CLI + Native Gates"]
  P0 --> Router["Stack Archetype Router (5 Progressive Playbooks)"]
  Router --> Crew["4-Role Audit Crew (Arch | Security | UI/AI | Challenger)"]
  Router --> Probe["Phase 5: Headless CDP DOM & Runtime Security Probe"]
  Crew --> Scorer["Deterministic 5-Pillar Scorer (triagedSafe + Hard Caps)"]
  Probe --> Scorer
  Scorer --> Report["P0-P3 Evidence Report + Coverage Ledger + SARIF 2.1.0"]
  Report --> Waves["Surgical Waves 1-4 + Stop-Hook Re-Verification"]
```

---

## Deterministic Code vs AI Agent Reasoning

ProdSeal never asks an LLM to guess metrics that code can compute deterministically, and never pretends static regexes alone can replace architectural security reasoning.

| Audit Dimension | Deterministic Engine (`preflight-scan`, `dom-audit-probe`, `score-audit`, Native CI) | AI Agent Semantic Audit (`SKILL.md` + 5 Progressive Domain Playbooks) |
| :--- | :--- | :--- |
| **Secrets & `.gitignore`** | `32` token & context-gated hex patterns with **linear `O(n)` pre-bucket redaction** (`[REDACTED:<rule>]`), regex/constant/test triage, `.gitignore` & unignored `uploads/` checks | Traces secret blast radius, client-bundle leaks (`NEXT_PUBLIC_*` / `VITE_*`), and rotation order |
| **Build, Types, Lint & Anti-Gaming** | Exact exit codes for `tsc`/`pyright`/`cargo`/`go`/`dotnet`; flags `.skip`, `@ts-ignore`, `eslint-disable`, `ignoreBuildErrors`, mutating `lint --fix`, empty `catch {}` | Diagnoses root type/test mismatches and fixes implementation cleanly without weakening assertions |
| **UI Overflow, Contrast & Runtime Signals** | Headless CDP DOM probe measures exact `getBoundingClientRect()` overflow (`320px → 1920px`), WCAG 2.2 AA luminance, `<44px` targets, occlusion (`2.4.11`), `ariaHiddenFocusable`, `nonSemanticClickables`, mixed-content/SRI/autocomplete `securitySignals`, `LCP`/`CLS` | Repairs responsive flex/grid `min-w-0` hierarchies, HTTP-200 soft-error traps, async filter/sign-out races, and Loading/Empty/Error states |
| **Security, Authz & Ledger Invariants** | `96` rules flag SQLi/NoSQLi/XXE/SSTI, JWT `alg:none`/confusion, deserialization, prototype pollution, `timingSafeEqual`, CORS reflection, `postMessage('*')`, CSP, SRI, `curl\|sh`, ledger traps, unpinned Actions, public IaC | Executes 100% Entrypoint Inventory, Cross-Layer Parity, 10-variant BOLA/IDOR & 7-path ATO sweeps, `A → B → C` chain synthesis, 10 Universal Ledger Invariants, and Adversarial Challenger refute pass |
| **AI Agents, MCP & CLI** | Flags unbounded tool loops, stdout JSON pollution, missing CLI flags/exit codes, oversized binary assets | Audits indirect prompt-injection kill chains, `FROZEN_PATHS` self-edit deny-list, Skill/MCP droppers (`npx -y`/`uvx`), stream cancellation, WebGL & native disposal |
| **Scoring & Release Verdict** | Deterministic `0–100` 5-pillar formula (`triagedSafe` requires verified rationale `>= 8` chars); any `P0` or red gate caps verdict at `BLOCKED` (`<= 69`) | Deduplicates `path:line` findings, logs Coverage Ledger, sequences Waves 1–4, and enforces the Stop Hook |

---

## Domain Playbooks & Standards Mapping

Playbooks load **progressively** based on stack archetypes discovered during Phase 0, keeping context windows lean while enforcing deep domain rigor:

| Playbook | Target Stacks | Mapped Industry Standards & Security Frameworks |
| :--- | :--- | :--- |
| **[`ui-ux-and-web.md`](./skills/prodseal/references/ui-ux-and-web.md)** | Next.js, React, Vue, Svelte, Astro, Tailwind v4, Design Systems, Marketing & SaaS Web | **WCAG 2.2 AA** (`1.4.3`, `1.4.11`, `2.4.7`, `2.4.11`, `2.5.8`, `3.1.1`, `4.1.2`), **Core Web Vitals** (`LCP`, `CLS`, `INP`), `320px → 1920px` overflow, HTTP-200 soft errors, async race/cache hygiene, SRI/`postMessage`, Web Cache Deception, SEO/OG/JSON-LD |
| **[`backend-data-commerce.md`](./skills/prodseal/references/backend-data-commerce.md)** | REST/tRPC/GraphQL APIs, Server Actions, PostgreSQL/Prisma/Drizzle/Firestore, Stripe/Adyen/PayPal/Paddle/Midtrans/Xendit | **OWASP Top 10:2021** (`A01`–`A10`), 10-variant BOLA/IDOR, BOPLA/BFLA, 7-path ATO, JWT/OAuth2/WS CSWSH, HTTP/2 single-packet TOCTOU, IP-pinned SSRF, minor-unit/Decimal math, raw-body HMAC + `timingSafeEqual` |
| **[`ai-agents-cli-native.md`](./skills/prodseal/references/ai-agents-cli-native.md)** | LLM Apps, Multi-Agent Systems, MCP Servers, Node/Go/Rust/Python CLIs, SDKs, Electron/Tauri, Mobile (Android/iOS), R3F/WebGL | **OWASP LLM Top 10:2025**, indirect prompt-injection & `FROZEN_PATHS`, Skill/MCP dropper checks (`npx -y`/`uvx`/`postinstall`), read-only vs mutating lanes, bounded `maxSteps`/cost breakers, Android/Swift/GPU hardening |
| **[`infra-ci-supply-chain.md`](./skills/prodseal/references/infra-ci-supply-chain.md)** | GitHub Actions, Dockerfiles, Terraform/IaC, Lockfiles, GraphQL Gateways, Reverse Proxies, Observability | GitHub Actions SHA pinning & `${{ }}` safety, non-root pinned container digests, least-privilege IaC, lockfile provenance, SSR standalone & reverse-proxy interlocks, request smuggling, `mkdtemp`, link hygiene |
| **[`security-chains-and-ledger-invariants.md`](./skills/prodseal/references/security-chains-and-ledger-invariants.md)** | SQL/Fiat Ledgers, Payment Engines, EVM (`.sol`/`.vy`), Rust/Account VMs (Anchor/CosmWasm/NEAR), Move (`.move`), Web3 UIs/RPCs | **10 Universal Ledger Invariants** (conservation, directional rounding, oracle bounds, domain-separated nonces, CEI/solvency, slippage safety), **`A → B → C` Attack-Chain Matrix**, Autonomous AI Hacking-Agent Defense |

---

## GitHub Actions, SARIF & Baseline Ratcheting

### 1. Native SARIF 2.1.0 Code Scanning in GitHub Actions

Drop `.github/workflows/prodseal.yml` into any repository to execute a **single-pass scan** and surface findings directly in **GitHub Security → Code Scanning** and the PR Step Summary:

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

Or run a single-pass multi-output scan directly in GitLab CI, Buildkite, CircleCI, or Jenkins:

```bash
npx --yes prodseal scan . --json-out prodseal-scan.json --sarif-out prodseal-results.sarif --markdown-out prodseal-summary.md --fail-on p0
```

### 2. Zero-Regression Baseline Ratcheting (Legacy Monorepos)

Adopting strict release gates on an existing codebase never requires fixing all historical debt on day one. Snapshot your sanitized fingerprint baseline once and fail CI strictly on **newly introduced** issues:

```bash
# 1. Capture a sanitized fingerprint baseline once (commit .prodseal-baseline.json)
npx prodseal scan . --save-baseline .prodseal-baseline.json

# 2. In CI, fail PRs that add new findings while tracking resolved historical debt
npx prodseal scan . --compare-baseline .prodseal-baseline.json --fail-on p0
```

### 3. Audited Inline Suppressions

When a specific line is an intentional, reviewed exception, suppress only that exact rule with a mandatory rationale. ProdSeal audits and surfaces every active suppression in the final report:

```js
// prodseal-ignore-next-line SINK-003 -- HTML is pre-sanitized by DOMPurify strict profile
container.innerHTML = sanitizedMarkup;
```

---

## CLI Reference

| Command | Purpose | Key Flags |
| :--- | :--- | :--- |
| `npx prodseal scan [dir]` | Run deterministic static preflight scan (`96` rules) | `--format text\|json\|markdown\|sarif`, `--sarif-out <file>`, `--markdown-out <file>`, `--json-out <file>`, `--fail-on p0\|p1\|p2\|any\|<bucket>`, `--ignore <glob>`, `--no-limit`, `--save-baseline <file>`, `--compare-baseline <file>` |
| `npx prodseal dom-audit <url>` | Run headless CDP DOM metrology & security probe (`alias: dom-probe`) | `--viewport mobile\|tablet\|laptop\|desktop\|both\|all\|WxH,...`, `--format text\|json`, `--timeout <ms>`, `--chrome-path <path>` |
| `npx prodseal score` | Compute deterministic 5-pillar `0–100` score & verdict | `--scan <scan.json>`, `--gates <gates.json>`, `--format text\|json\|markdown` |
| `npx prodseal init [dir]` | Install skills, adapters & bounded pointers into AI agents | `--target <list\|all>`, `--global`, `--rules-only`, `--with-instructions`, `--symlink`, `--dry-run`, `--yes`, `--format text\|json` |
| `npx prodseal update [dir]` | Refresh installed skills, rule adapters & marker blocks | `--target <list\|all>`, `--global`, `--symlink`, `--dry-run`, `--yes`, `--format text\|json` |
| `npx prodseal doctor [dir]` | Verify installed skills, adapter drift & runtime prerequisites | `--target <list\|all>`, `--global`, `--check-drift`, `--format text\|json` |
| `npx prodseal uninstall [dir]` | Remove ProdSeal adapters and bounded marker blocks safely | `--target <list\|all>`, `--global`, `--dry-run`, `--format text\|json` |

---

## Contributing, Security & License

- **Contributing:** Read [CONTRIBUTING.md](./CONTRIBUTING.md) and [AGENTS.md](./AGENTS.md). All contributions preserve zero runtime npm dependencies, single-source edits under `skills/prodseal/`, fixture-backed `node --test` coverage (`53` tests), `verify-adapters --check` green gates, and a clean `node bin/cli.mjs scan . --fail-on any` self-check.
- **Security Policy:** See [SECURITY.md](./SECURITY.md) for private vulnerability reporting and our **Redaction-First Security Invariant** (any bug capable of emitting an unredacted secret snippet is treated as a `P0` vulnerability).
- **Changelog:** Read [CHANGELOG.md](./CHANGELOG.md) or view [GitHub Releases](https://github.com/0xheycat/prodseal/releases).
- **Code of Conduct:** Governed by the [Contributor Covenant](./CODE_OF_CONDUCT.md).
- **License:** Released under the [MIT License](./LICENSE), Copyright (c) 2026 `0xheycat` and contributors.
