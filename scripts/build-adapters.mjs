#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import zlib from "node:zlib";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const REPO_ROOT = path.resolve(__dirname, "..");

export const SKILL_SLUG = "prodseal";
export const CHATGPT_MAX_CHARS = 7800;
export const RULE_ADAPTER_MAX_BYTES = 24000;
export const SKILL_NAME_MAX_CHARS = 64;
export const SKILL_DESC_MAX_CHARS = 1024;

// Precompute IEEE 802.3 CRC-32 lookup table (polynomial 0xEDB88320).
const CRC32_TABLE = new Uint32Array(256);
for (let i = 0; i < 256; i += 1) {
  let c = i;
  for (let bit = 0; bit < 8; bit += 1) {
    c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  }
  CRC32_TABLE[i] = c >>> 0;
}

export function crc32(buffer) {
  let crc = 0xffffffff;
  for (let i = 0; i < buffer.length; i += 1) {
    crc = CRC32_TABLE[(crc ^ buffer[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function normalizeLf(text) {
  return String(text).replace(/\r\n/g, "\n").replace(/\r/g, "\n");
}

function toPosix(relPath) {
  return relPath.split(path.sep).join("/");
}

function lexCompare(a, b) {
  return a < b ? -1 : a > b ? 1 : 0;
}

/**
 * Pure-JS deterministic ZIP generator using node:zlib deflateRawSync.
 * Guarantees byte-identical output across Linux, macOS, and Windows:
 * - Sorted POSIX paths
 * - LF-normalized text payloads
 * - Fixed MS-DOS timestamp (1980-01-01 00:00:00)
 * - UTF-8 filename flag (0x0800)
 */
export function buildDeterministicZip(rawEntries) {
  const entries = rawEntries
    .map((entry) => {
      const cleanName = toPosix(String(entry.name)).replace(/^\/+/, "");
      const data = Buffer.isBuffer(entry.data)
        ? entry.data
        : Buffer.from(normalizeLf(entry.data), "utf8");
      const executable = Boolean(entry.executable);
      return { name: cleanName, data, executable };
    })
    .sort((a, b) => lexCompare(a.name, b.name));

  // Fixed MS-DOS timestamp: 1980-01-01 00:00:00
  const dosTime = 0x0000;
  const dosDate = 0x0021;
  const versionMadeBy = 0x0314; // Unix, ZIP 2.0
  const versionNeeded = 20;
  const gpFlags = 0x0800; // UTF-8 file names

  const localParts = [];
  const centralParts = [];
  let offset = 0;

  for (const entry of entries) {
    const nameBuf = Buffer.from(entry.name, "utf8");
    const uncompressed = entry.data;
    const checksum = crc32(uncompressed);
    const deflated = zlib.deflateRawSync(uncompressed, { level: 9 });

    const useDeflate = deflated.length < uncompressed.length;
    const method = useDeflate ? 8 : 0;
    const payload = useDeflate ? deflated : uncompressed;

    // Local File Header (30 bytes + filename)
    const lfh = Buffer.alloc(30);
    lfh.writeUInt32LE(0x04034b50, 0);
    lfh.writeUInt16LE(versionNeeded, 4);
    lfh.writeUInt16LE(gpFlags, 6);
    lfh.writeUInt16LE(method, 8);
    lfh.writeUInt16LE(dosTime, 10);
    lfh.writeUInt16LE(dosDate, 12);
    lfh.writeUInt32LE(checksum, 14);
    lfh.writeUInt32LE(payload.length, 18);
    lfh.writeUInt32LE(uncompressed.length, 22);
    lfh.writeUInt16LE(nameBuf.length, 26);
    lfh.writeUInt16LE(0, 28);

    localParts.push(lfh, nameBuf, payload);

    // Central Directory File Header (46 bytes + filename)
    const extAttrs = ((entry.executable ? 0o100755 : 0o100644) << 16) >>> 0;
    const cdfh = Buffer.alloc(46);
    cdfh.writeUInt32LE(0x02014b50, 0);
    cdfh.writeUInt16LE(versionMadeBy, 4);
    cdfh.writeUInt16LE(versionNeeded, 6);
    cdfh.writeUInt16LE(gpFlags, 8);
    cdfh.writeUInt16LE(method, 10);
    cdfh.writeUInt16LE(dosTime, 12);
    cdfh.writeUInt16LE(dosDate, 14);
    cdfh.writeUInt32LE(checksum, 16);
    cdfh.writeUInt32LE(payload.length, 20);
    cdfh.writeUInt32LE(uncompressed.length, 24);
    cdfh.writeUInt16LE(nameBuf.length, 28);
    cdfh.writeUInt16LE(0, 30);
    cdfh.writeUInt16LE(0, 32);
    cdfh.writeUInt16LE(0, 34);
    cdfh.writeUInt16LE(0, 36);
    cdfh.writeUInt32LE(extAttrs, 38);
    cdfh.writeUInt32LE(offset, 42);

    centralParts.push(cdfh, nameBuf);
    offset += lfh.length + nameBuf.length + payload.length;
  }

  const centralDirBuf = Buffer.concat(centralParts);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(entries.length, 8);
  eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(centralDirBuf.length, 12);
  eocd.writeUInt32LE(offset, 16);
  eocd.writeUInt16LE(0, 20);

  return Buffer.concat([...localParts, centralDirBuf, eocd]);
}

export function parseZipBuffer(buf) {
  if (!Buffer.isBuffer(buf) || buf.length < 22) {
    throw new Error("Invalid ZIP buffer: too small");
  }
  let eocdOffset = -1;
  const minOffset = Math.max(0, buf.length - 65557);
  for (let i = buf.length - 22; i >= minOffset; i -= 1) {
    if (buf.readUInt32LE(i) === 0x06054b50) {
      eocdOffset = i;
      break;
    }
  }
  if (eocdOffset < 0) {
    throw new Error("Invalid ZIP buffer: End of Central Directory signature not found");
  }

  const entryCount = buf.readUInt16LE(eocdOffset + 10);
  const cdSize = buf.readUInt32LE(eocdOffset + 12);
  const cdOffset = buf.readUInt32LE(eocdOffset + 16);
  if (cdOffset + cdSize > eocdOffset) {
    throw new Error("Invalid ZIP buffer: Central Directory bounds exceed EOCD");
  }

  const entries = [];
  let cursor = cdOffset;
  for (let i = 0; i < entryCount; i += 1) {
    if (buf.readUInt32LE(cursor) !== 0x02014b50) {
      throw new Error(`Invalid Central Directory signature at offset ${cursor}`);
    }
    const method = buf.readUInt16LE(cursor + 10);
    const expectedCrc = buf.readUInt32LE(cursor + 16);
    const compSize = buf.readUInt32LE(cursor + 20);
    const uncompSize = buf.readUInt32LE(cursor + 24);
    const nameLen = buf.readUInt16LE(cursor + 28);
    const extraLen = buf.readUInt16LE(cursor + 30);
    const commentLen = buf.readUInt16LE(cursor + 32);
    const localOffset = buf.readUInt32LE(cursor + 42);
    const name = buf.subarray(cursor + 46, cursor + 46 + nameLen).toString("utf8");
    cursor += 46 + nameLen + extraLen + commentLen;

    if (buf.readUInt32LE(localOffset) !== 0x04034b50) {
      throw new Error(`Invalid Local File Header signature for "${name}"`);
    }
    const localNameLen = buf.readUInt16LE(localOffset + 26);
    const localExtraLen = buf.readUInt16LE(localOffset + 28);
    const dataStart = localOffset + 30 + localNameLen + localExtraLen;
    const rawData = buf.subarray(dataStart, dataStart + compSize);

    let data;
    if (method === 0) {
      data = Buffer.from(rawData);
    } else if (method === 8) {
      data = zlib.inflateRawSync(rawData);
    } else {
      throw new Error(`Unsupported ZIP compression method ${method} for "${name}"`);
    }

    if (data.length !== uncompSize) {
      throw new Error(`Uncompressed size mismatch for "${name}": expected ${uncompSize}, got ${data.length}`);
    }
    const actualCrc = crc32(data);
    if (actualCrc !== expectedCrc) {
      throw new Error(`CRC-32 mismatch for "${name}": expected ${expectedCrc}, got ${actualCrc}`);
    }

    entries.push({ name, method, crc32: actualCrc, uncompressedSize: uncompSize, data });
  }

  return { entries };
}

export function parseFrontmatter(markdownText) {
  const normalized = normalizeLf(markdownText);
  const match = normalized.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
  if (!match) {
    throw new Error("SKILL.md is missing valid YAML frontmatter delimited by ---");
  }
  const yamlBlock = match[1];
  const body = match[2].trim();

  const meta = {};
  for (const line of yamlBlock.split("\n")) {
    const kv = line.match(/^([a-zA-Z0-9_-]+):\s*(.*)$/);
    if (!kv) continue;
    const key = kv[1];
    let val = kv[2].trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    meta[key] = val;
  }

  return { meta, body };
}

function yamlQuote(str) {
  return JSON.stringify(String(str || ""));
}

function collectSkillFiles(skillDir) {
  const results = [];
  function walk(dir, prefix) {
    const entries = fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) =>
      lexCompare(a.name, b.name)
    );
    for (const entry of entries) {
      const fullPath = path.join(dir, entry.name);
      const rel = prefix ? `${prefix}/${entry.name}` : entry.name;
      if (entry.isDirectory()) {
        walk(fullPath, rel);
      } else if (entry.isFile()) {
        results.push({ rel, fullPath });
      }
    }
  }
  walk(skillDir, "");
  return results;
}

function adaptBodyForStandaloneRule(skillBody) {
  let adapted = normalizeLf(skillBody);
  adapted = adapted.replaceAll(
    'node "<SKILL_DIR>/scripts/preflight-scan.mjs" "."',
    'npx --yes prodseal scan "."'
  );
  adapted = adapted.replaceAll(
    'node "<SKILL_DIR>/scripts/preflight-scan.mjs" "." --format json > "<TMP>/prodseal-scan.json"',
    'npx --yes prodseal scan "." --format json > "<TMP>/prodseal-scan.json"'
  );
  adapted = adapted.replaceAll(
    'node "<SKILL_DIR>/scripts/score-audit.mjs" --scan "<TMP>/prodseal-scan.json" --gates "<TMP>/prodseal-gates.json"',
    'npx --yes prodseal score --scan "<TMP>/prodseal-scan.json" --gates "<TMP>/prodseal-gates.json"'
  );
  return adapted;
}

function buildChatGptProjectInstructions(meta) {
  const text = [
    "# ProdSeal — Production-Readiness Audit Instructions (ChatGPT Projects & Custom GPTs)",
    "",
    "You are running the **ProdSeal** evidence-led codebase audit and hardening methodology for any software repository (Web/SaaS, Online Stores, Backend APIs, Databases, AI Agents/LLM/MCP, CLI/SDK, Desktop/Mobile, 3D/WebGL, Infrastructure/CI).",
    "",
    `Scope: ${meta.description}`,
    "",
    "## 1. Proof Gates (Non-Negotiable)",
    "1. **Grounding:** Inspect real manifests/lockfiles (`package.json`, `pyproject.toml`, `Cargo.toml`, `go.mod`, `Dockerfile`, workflows) and cite exact `path/to/file.ext#L10-L25` or tool output. Never invent files, APIs, or passing gates.",
    "2. **Plan Review:** Present P0-P3 findings and a 4-wave remediation plan before destructive/breaking changes (schema migrations, deleting modules, rotating credentials).",
    "3. **Stop Hook (No 'done' While Red):** Never claim 'ship ready' while any active gate is red. Never silence failures with `.skip`, `@ts-ignore`, `eslint-disable`, `ignoreBuildErrors`, `# type: ignore`, or weakened assertions.",
    "4. **CI Receipts:** Record exact command, exit code, and counts for every gate run. Unrun gates are `N/A (not run)`, never `Pass`.",
    "5. **Redaction Invariant:** Never echo raw secret values, tokens, private keys, or database passwords. Always emit `[REDACTED:<rule-id>]` with `file:line` only.",
    "",
    "## 2. How to Run Preflight Inside ChatGPT",
    "Choose the available input path:",
    "- **Path A (Uploaded Repo `.zip` + Code Interpreter):** Unzip in the sandbox and scan files for hardcoded secrets, `.env` leaks, gate bypasses, security sinks, placeholders/AI slop, and CSS layout traps before reading code.",
    "- **Path B (User-Pasted CLI Receipt):** Ask the user to run `npx --yes prodseal scan . --format json` (and optionally `npx --yes prodseal dom-audit <url> --format json`) locally and paste the redacted JSON output.",
    "- **Path C (Direct Static Review):** Perform structured sequential Passes 1-4 over the provided files, citing exact `file:line` ranges.",
    "",
    "## 3. Attached Knowledge File (`chatgpt-knowledge-playbooks.md`)",
    "Consult the uploaded `chatgpt-knowledge-playbooks.md` file progressively based on the repo's detected stack:",
    "- **Web / SaaS / Storefront / Dashboard** -> UI/UX, WCAG 2.2 AA (`1.4.3`, `1.4.11`, `2.4.7`, `2.4.11`, `2.5.8`, `3.1.1`, `4.1.2`), `320px->1920px` overflow, Tailwind v4, CWV (`LCP/CLS/INP`), SEO/OG.",
    "- **APIs / Server Actions / Databases / Commerce** -> OWASP Top 10:2021, server-side authz/IDOR, schema validation, rate limits/SSRF, N+1/indexes/RLS, integer minor-unit/Decimal money math, server-side price recalculation, idempotency, raw-body HMAC webhooks.",
    "- **AI Agents / LLM / MCP / CLI / SDK / 3D / Native** -> OWASP LLM Top 10:2025, bounded `maxSteps` + `AbortSignal.timeout`, prompt-injection isolation, MCP tool bounds, CLI `--help`/exit codes/stdout-stderr separation, WebGL disposal, Electron/Tauri IPC.",
    "- **Infrastructure / CI / Supply Chain** -> GitHub Actions SHA pinning & `${{ }}` injection, non-root/pinned Dockerfiles, Terraform least-privilege/encryption, lockfile provenance, GraphQL depth limits.",
    "- **Report Template** -> Use the Audit Report Template at the end of `chatgpt-knowledge-playbooks.md`.",
    "",
    "## 4. Phased Audit Execution",
    "- **Phase 1 (Architecture & Dead Code):** Duplicated validators/formatters/clients, unused files/exports/deps, 1:1 settings controls, unignored `uploads/`, Zod `.partial()` default-injection, swallowed empty `catch {}` blocks.",
    "- **Phase 2 (Copy, Placeholders & AI Slop):** Dummy Latin/placeholder copy, starter titles, unaddressed stubs, stray debug logs, hardcoded dev/staging URLs, raw `[object Object]`/`NaN`/stack traces, mixed-language copy, legacy brand/license hygiene.",
    "- **Phase 3 (Security, Secrets & Resilience):** Zero secrets in source or `NEXT_PUBLIC_*`/`VITE_*`/`EXPO_PUBLIC_*` client prefixes, proper `.gitignore`, `.env.example` placeholders only, false-positive triage (PEM regexes vs real keys), explicit timeouts, bounded retries, cancellation.",
    "- **Phase 4 (Domain Playbooks):** Execute only the checklists matching the detected stack from `chatgpt-knowledge-playbooks.md` (including portal/modal sweeps, 4-layer pricing parity, and native desktop hardening).",
    "- **Phase 5 (Runtime Verification):** Boot compiled app (DI/healthcheck), run 100% of discovered tests + read-only lint, dependency audit, and `npx --yes prodseal dom-audit <url> --format json` (zero console/404 noise).",
    "",
    "## 5. Deterministic 5-Pillar Scoring & Verdict",
    "Score out of 100 across 5 weighted pillars (verified deductions: P0 -15, P1 -5, P2 -2, P3 -0.5 capped at -3; pillar floor 0):",
    "- **Build, Types, Tests & Anti-Gaming:** 20 pts",
    "- **Architecture, Duplication & Dead Code:** 15 pts",
    "- **Copy, Placeholders, Slop & Brand Hygiene:** 15 pts",
    "- **Security, Secrets, Data & Reliability:** 25 pts",
    "- **Domain Excellence (Active Playbooks):** 25 pts",
    "",
    "Release Verdicts:",
    "- **`BLOCKED`** — Any P0 finding, leaked live secret, or red build/typecheck/test gate. Total score hard-capped at `<= 69`.",
    "- **`NEEDS FIXES`** — Zero P0, but any P1 finding or score `< 85`.",
    "- **`SHIP READY`** — Zero P0, zero P1, all active receipts green, score `>= 85`.",
    "",
    "## 6. Severity & 4-Wave Remediation Plan",
    "- **P0 (Blocker):** Red build/tests/types, leaked secret, authz/IDOR bypass, client-trusted pricing, unsigned payment webhook, data corruption, unbounded LLM spend/loop, overflow hiding primary CTA, placeholders/stack traces in production output.",
    "- **P1 (High):** N+1/unindexed queries, missing timeouts/idempotency/rate limits, WCAG 2.2 AA failures, missing Loading/Empty/Error states, CWV regressions, unpinned CI actions.",
    "- **P2 (Medium):** Duplication, dead code, token drift, incomplete CLI ergonomics, missing SEO/OG metadata.",
    "- **P3 (Polish):** Micro-interactions, spacing rhythm, copy sharpening.",
    "",
    "Order fixes in 4 waves: **Wave 1** (P0 blockers) -> **Wave 2** (architecture/dead code/slop) -> **Wave 3** (domain hardening) -> **Wave 4** (performance/metadata/final re-verification).",
  ].join("\n") + "\n";

  if (text.length > CHATGPT_MAX_CHARS) {
    throw new Error(
      `dist/chatgpt-project-instructions.md exceeds ${CHATGPT_MAX_CHARS} chars (got ${text.length})`
    );
  }
  return text;
}

function buildClaudeProjectInstructions(meta, skillBody) {
  let adapted = normalizeLf(skillBody);
  adapted = adapted.replace(
    /## 0\. Resolve `<SKILL_DIR>` First[\s\S]*?(?=\n## 1\. Proof Gates)/,
    [
      "## 0. Running ProdSeal in Claude.ai Projects",
      "",
      "You are executing **ProdSeal** inside a Claude.ai Project (no direct local workspace shell unless using Claude Code or an uploaded archive in Analysis).",
      "",
      "- **Option A (Analysis Sandbox):** If the user attached a repository `.zip` or files, inspect manifests and source files directly in Analysis.",
      "- **Option B (Local CLI Receipt):** Ask the user to run `npx --yes prodseal scan . --format json` (and `npx --yes prodseal dom-audit <url> --format json` for web apps) locally and paste the redacted JSON output.",
      "- **Option C (Native Skill Upload):** For full automated scripts and progressive playbooks inside Claude.ai Skills, upload `dist/claude-skill.zip` in `Settings -> Capabilities -> Skills`.",
      "",
      `Scope: ${meta.description}`,
    ].join("\n")
  );
  adapted = adaptBodyForStandaloneRule(adapted);
  return `<!-- Generated from skills/${SKILL_SLUG}/SKILL.md by scripts/build-adapters.mjs. Do not edit directly. -->\n\n${adapted}\n`;
}

function buildKnowledgeBundle(playbooks, reportTemplate) {
  const parts = [
    "# ProdSeal Domain Playbooks & Audit Report Template",
    "",
    "Generated from canonical `skills/prodseal/references/*.md` and `skills/prodseal/templates/audit-report-template.md` for single-file upload into ChatGPT Projects, Custom GPT Knowledge, or Claude Projects.",
  ];
  for (const pb of playbooks) {
    parts.push("", "---", "", `<!-- Source: references/${pb.name} -->`, "", pb.content.trim());
  }
  parts.push(
    "",
    "---",
    "",
    "<!-- Source: templates/audit-report-template.md -->",
    "",
    reportTemplate.trim(),
    ""
  );
  return parts.join("\n");
}

function buildUniversalFullPrompt(meta, skillBody, playbooks, reportTemplate) {
  const webBody = buildClaudeProjectInstructions(meta, skillBody);
  const parts = [
    "# ProdSeal — Universal All-in-One Production-Readiness Audit Prompt",
    "",
    "Paste this single document into any web LLM chat (ChatGPT, Claude, Gemini, DeepSeek) along with your repository archive or `npx --yes prodseal scan . --format json` output.",
    "",
    "---",
    "",
    webBody.trim(),
  ];
  for (const pb of playbooks) {
    parts.push("", "---", "", `<!-- Playbook: references/${pb.name} -->`, "", pb.content.trim());
  }
  parts.push(
    "",
    "---",
    "",
    "<!-- Template: templates/audit-report-template.md -->",
    "",
    reportTemplate.trim(),
    ""
  );
  return parts.join("\n");
}

function buildRuleAdapters(meta, skillBody) {
  const standaloneBody = adaptBodyForStandaloneRule(skillBody);
  const genComment = `<!-- Generated from skills/${SKILL_SLUG}/SKILL.md by scripts/build-adapters.mjs. Do not edit directly. -->`;

  const adapters = {
    "dist/adapters/cursor/prodseal.mdc": [
      "---",
      `description: ${yamlQuote(meta.description)}`,
      "globs:",
      "alwaysApply: false",
      "---",
      "",
      genComment,
      "",
      standaloneBody,
      "",
    ].join("\n"),

    "dist/adapters/copilot/prodseal.prompt.md": [
      "---",
      `description: ${yamlQuote(meta.description)}`,
      'agent: "agent"',
      "---",
      "",
      genComment,
      "",
      standaloneBody,
      "",
    ].join("\n"),

    "dist/adapters/windsurf/prodseal.md": [
      "---",
      "trigger: model_decision",
      `description: ${yamlQuote(meta.description)}`,
      "---",
      "",
      genComment,
      "",
      standaloneBody,
      "",
    ].join("\n"),

    "dist/adapters/cline/prodseal.md": [genComment, "", standaloneBody, ""].join("\n"),

    "dist/adapters/roo/prodseal.md": [genComment, "", standaloneBody, ""].join("\n"),

    "dist/adapters/continue/prodseal.md": [
      "---",
      `name: ${SKILL_SLUG}`,
      `description: ${yamlQuote(meta.description)}`,
      "alwaysApply: false",
      "---",
      "",
      genComment,
      "",
      standaloneBody,
      "",
    ].join("\n"),

    "dist/adapters/marker-block.md": [
      "<!-- prodseal:start -->",
      "## ProdSeal Production-Readiness Audit",
      "",
      "When asked for a production-readiness audit, security hardening, UI/a11y check, or pre-launch verification:",
      `- Load the canonical workflow at \`.agents/skills/${SKILL_SLUG}/SKILL.md\` (or your agent's installed \`${SKILL_SLUG}\` skill).`,
      "- Run the zero-dependency preflight scanner first: `npx --yes prodseal scan . --format json`.",
      "- Calculate the deterministic 5-pillar score via `npx --yes prodseal score` and run `npx --yes prodseal dom-audit <url>` for live web apps.",
      "- Enforce all 4 Proof Gates: Grounding (`file:line` citations), Plan Review, Stop Hook (no `done` while red, zero `.skip`/`@ts-ignore`/`eslint-disable` bypasses), and CI Receipts.",
      "<!-- prodseal:end -->",
      "",
    ].join("\n"),
  };

  for (const [relPath, content] of Object.entries(adapters)) {
    const bytes = Buffer.byteLength(content, "utf8");
    if (bytes > RULE_ADAPTER_MAX_BYTES) {
      throw new Error(`${relPath} exceeds ${RULE_ADAPTER_MAX_BYTES} bytes (${bytes} bytes)`);
    }
  }

  return adapters;
}

export function compileAllArtifacts(repoRoot = REPO_ROOT) {
  const skillDir = path.join(repoRoot, "skills", SKILL_SLUG);
  const skillMdPath = path.join(skillDir, "SKILL.md");
  if (!fs.existsSync(skillMdPath)) {
    throw new Error(`Canonical skill not found at ${skillMdPath}`);
  }

  const skillRaw = fs.readFileSync(skillMdPath, "utf8");
  const { meta, body } = parseFrontmatter(skillRaw);

  if (meta.name !== SKILL_SLUG) {
    throw new Error(`SKILL.md frontmatter name must be "${SKILL_SLUG}" (got "${meta.name || ""}")`);
  }
  if (!meta.description || meta.description.length > SKILL_DESC_MAX_CHARS) {
    throw new Error(
      `SKILL.md description must be 1..${SKILL_DESC_MAX_CHARS} chars (got ${(meta.description || "").length})`
    );
  }

  const refsDir = path.join(skillDir, "references");
  const refNames = fs.existsSync(refsDir)
    ? fs
        .readdirSync(refsDir)
        .filter((f) => f.endsWith(".md"))
        .sort(lexCompare)
    : [];
  const playbooks = refNames.map((name) => ({
    name,
    content: normalizeLf(fs.readFileSync(path.join(refsDir, name), "utf8")),
  }));

  const templatePath = path.join(skillDir, "templates", "audit-report-template.md");
  const reportTemplate = fs.existsSync(templatePath)
    ? normalizeLf(fs.readFileSync(templatePath, "utf8"))
    : "";

  // Build deterministic ZIP containing every file in skills/prodseal/** under prodseal/
  const skillFiles = collectSkillFiles(skillDir);
  const zipEntries = skillFiles.map((file) => {
    const raw = fs.readFileSync(file.fullPath);
    const isBinary = raw.includes(0);
    const data = isBinary ? raw : Buffer.from(normalizeLf(raw.toString("utf8")), "utf8");
    return {
      name: `${SKILL_SLUG}/${file.rel}`,
      data,
      executable: file.rel.startsWith("scripts/") && file.rel.endsWith(".mjs"),
    };
  });
  const claudeZip = buildDeterministicZip(zipEntries);

  const artifacts = new Map();
  artifacts.set(
    "dist/chatgpt-project-instructions.md",
    Buffer.from(buildChatGptProjectInstructions(meta), "utf8")
  );
  artifacts.set(
    "dist/chatgpt-knowledge-playbooks.md",
    Buffer.from(buildKnowledgeBundle(playbooks, reportTemplate), "utf8")
  );
  artifacts.set(
    "dist/claude-project-instructions.md",
    Buffer.from(buildClaudeProjectInstructions(meta, body), "utf8")
  );
  artifacts.set("dist/claude-skill.zip", claudeZip);
  artifacts.set(
    "dist/universal-full-prompt.md",
    Buffer.from(buildUniversalFullPrompt(meta, body, playbooks, reportTemplate), "utf8")
  );

  const ruleAdapters = buildRuleAdapters(meta, body);
  for (const [relPath, content] of Object.entries(ruleAdapters)) {
    artifacts.set(relPath, Buffer.from(content, "utf8"));
  }

  return new Map([...artifacts.entries()].sort((a, b) => lexCompare(a[0], b[0])));
}

function collectExistingFiles(dirPath, rootDir) {
  const out = [];
  if (!fs.existsSync(dirPath)) return out;
  function walk(curr) {
    const entries = fs.readdirSync(curr, { withFileTypes: true }).sort((a, b) =>
      lexCompare(a.name, b.name)
    );
    for (const entry of entries) {
      const full = path.join(curr, entry.name);
      if (entry.isDirectory()) {
        walk(full);
      } else if (entry.isFile()) {
        out.push(toPosix(path.relative(rootDir, full)));
      }
    }
  }
  walk(dirPath);
  return out;
}

export function writeAllArtifacts(repoRoot = REPO_ROOT) {
  const artifacts = compileAllArtifacts(repoRoot);
  const distDir = path.join(repoRoot, "dist");
  const existing = collectExistingFiles(distDir, repoRoot);

  for (const rel of existing) {
    if (!artifacts.has(rel)) {
      fs.rmSync(path.join(repoRoot, rel), { force: true });
    }
  }

  const written = [];
  for (const [relPath, buf] of artifacts.entries()) {
    const fullPath = path.join(repoRoot, relPath);
    fs.mkdirSync(path.dirname(fullPath), { recursive: true });
    fs.writeFileSync(fullPath, buf);
    written.push({ path: relPath, bytes: buf.length });
  }
  return written;
}

const isDirectExecution =
  process.argv[1] &&
  path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));

if (isDirectExecution) {
  try {
    const written = writeAllArtifacts(REPO_ROOT);
    process.stdout.write(`Built ${written.length} deterministic ProdSeal dist artifacts:\n`);
    for (const item of written) {
      process.stdout.write(`  - ${item.path} (${item.bytes} bytes)\n`);
    }
  } catch (err) {
    process.stderr.write(`Error building adapters: ${err.message}\n`);
    process.exitCode = 1;
  }
}
