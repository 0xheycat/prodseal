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

function replaceCliScriptCalls(text) {
  let out = normalizeLf(text);
  out = out.replaceAll(
    'node "<SKILL_DIR>/scripts/preflight-scan.mjs"',
    "npx --yes prodseal scan"
  );
  out = out.replaceAll(
    'node "<SKILL_DIR>/scripts/score-audit.mjs"',
    "npx --yes prodseal score"
  );
  out = out.replaceAll(
    "node <SKILL_DIR>/scripts/preflight-scan.mjs",
    "npx --yes prodseal scan"
  );
  out = out.replaceAll(
    "node <SKILL_DIR>/scripts/score-audit.mjs",
    "npx --yes prodseal score"
  );
  return out;
}

function rewriteStandaloneLinks(text, skillRelDir) {
  let out = text;
  if (skillRelDir) {
    const base = String(skillRelDir).replace(/\/+$/, "");
    out = out.replace(
      /\[[^\]]+\]\(\.\/references\/([^)\n]+)\)/g,
      (_, file) => `\`${base}/references/${file}\``
    );
    out = out.replace(
      /\[[^\]]+\]\(\.\/templates\/([^)\n]+)\)/g,
      (_, file) => `\`${base}/templates/${file}\``
    );
    out = out.replace(
      /\[[^\]]+\]\(\.\/scripts\/dom-audit-probe\.js\)/g,
      `\`${base}/scripts/dom-audit-probe.js\` (or \`npx --yes prodseal dom-audit <url>\`)`
    );
    out = out.replaceAll("`scripts/dom-audit-probe.js`", `\`${base}/scripts/dom-audit-probe.js\``);
    out = out.replaceAll("./references/", `${base}/references/`);
    out = out.replaceAll("./templates/", `${base}/templates/`);
    out = out.replaceAll("./scripts/", `${base}/scripts/`);
  } else {
    out = out.replace(
      /\[[^\]]+\]\(\.\/references\/([^)\n]+)\)/g,
      (_, file) => `\`references/${file}\``
    );
    out = out.replace(
      /\[[^\]]+\]\(\.\/templates\/([^)\n]+)\)/g,
      (_, file) => `\`templates/${file}\``
    );
    out = out.replace(
      /\[[^\]]+\]\(\.\/scripts\/dom-audit-probe\.js\)/g,
      "`npx --yes prodseal dom-audit <url>`"
    );
    out = out.replaceAll("./references/", "references/");
    out = out.replaceAll("./templates/", "templates/");
    out = out.replaceAll("./scripts/", "scripts/");
  }
  return out;
}

function adaptBodyForStandaloneRule(skillBody, skillRelDir = "") {
  let adapted = normalizeLf(skillBody);
  const base = String(skillRelDir || "").replace(/\/+$/, "");
  const cliNote = base
    ? `If \`${base}/\` is installed in your workspace, load its progressive playbooks and report template directly; otherwise use the \`npx --yes prodseal\` CLI commands above. Never invent an absolute user-profile path.`
    : "Use the `npx --yes prodseal` CLI commands above when running without a local skill folder. Never invent an absolute user-profile path.";

  adapted = adapted.replace(
    /## 0\. Resolve `<SKILL_DIR>` First[\s\S]*?(?=\n## 1\. Proof Gates)/,
    [
      "## 0. Running ProdSeal via CLI",
      "",
      "Run ProdSeal from the target repository root using Node.js `>= 20` (zero runtime dependencies):",
      "",
      "```bash",
      'npx --yes prodseal scan "."',
      'npx --yes prodseal score --scan "<TMP>/prodseal-scan.json" --gates "<TMP>/prodseal-gates.json"',
      "npx --yes prodseal dom-audit <url> --viewport both --format json",
      "```",
      "",
      cliNote,
      "",
    ].join("\n")
  );

  adapted = replaceCliScriptCalls(adapted);
  adapted = rewriteStandaloneLinks(adapted, base);

  if (adapted.includes("<SKILL_DIR>")) {
    throw new Error("Standalone rule adapter still contains unadapted <SKILL_DIR> placeholder");
  }
  return adapted;
}

function buildChatGptProjectInstructions(meta) {
  const text = [
    "# ProdSeal — Production-Readiness Audit Instructions (ChatGPT Projects & Custom GPTs)",
    "",
    "Run the **ProdSeal** evidence-led codebase audit across any stack (Web/SaaS, Commerce, APIs, DBs, Financial/Web3 Ledgers, AI/MCP, CLI/SDK, Desktop/Mobile, 3D/WebGL, Infra/CI).",
    "",
    `Scope: ${meta.description}`,
    "",
    "## 1. Proof Gates (Non-Negotiable)",
    "1. **Grounding & Control-Test:** Inspect real manifests/lockfiles and cite exact `path/to/file.ext#L10-L25` or tool output. Never use speculative `\"could/might/possibly\"` in P0/P1 findings: require an exploit/failure trace (`Actor -> Input -> file:line -> Impact`) verified by a Control-Test against intended behavior (retract by-design behavior; log verified safe leads via `triagedSafe`).",
    "2. **Plan Review:** Present P0-P3 findings and a 4-wave plan before breaking/destructive edits (migrations, deletions, key rotation).",
    "3. **Stop Hook (No 'done' While Red):** Never claim 'ship ready' while any active gate is red. Zero `.skip`, `@ts-ignore`, `eslint-disable`, `ignoreBuildErrors`, `# type: ignore`, or weakened assertions.",
    "4. **CI Receipts:** Record command, exit code, and counts for every gate. Unrun gates are `N/A (not run)`, never `Pass`.",
    "5. **Redaction Invariant:** Never echo raw secrets, tokens, keys, or DB passwords. Emit `[REDACTED:<rule-id>]` + `file:line` only.",
    "",
    "## 2. Running Preflight Inside ChatGPT",
    "- **Path A (Repo `.zip` + Code Interpreter):** Unzip and scan for hardcoded secrets, `.env` leaks, gate bypasses, sinks, slop, and CSS layout traps before deep-reading.",
    "- **Path B (User CLI Receipt):** Ask user to run `npx --yes prodseal scan . --format json` (add `--sarif-out`/`--markdown-out` for single-pass CI, `dom-audit <url> --format json` for UI, `prodseal update` / `doctor --check-drift` for adapter sync) and paste redacted JSON.",
    "- **Path C (Static Review):** Run structured passes over provided files, citing exact `file:line` ranges.",
    "",
    "## 3. Attached Knowledge (`chatgpt-knowledge-playbooks.md`)",
    "Load only matching playbooks progressively from `chatgpt-knowledge-playbooks.md`:",
    "- **Web / SaaS / Storefront / Dashboard** -> `ui-ux-and-web.md`: WCAG 2.2 AA (`1.4.3`, `1.4.11`, `2.4.7`, `2.4.11`, `2.5.8`, `3.1.1`, `4.1.2`), `320px->1920px` overflow, HTTP-200 soft errors/races, `postMessage`/SRI, CWV (`LCP/CLS/INP`), SEO/OG.",
    "- **APIs / Server Actions / DBs / Commerce** -> `backend-data-commerce.md`: OWASP Top 10:2021, 10-variant BOLA/IDOR & 7-path ATO, JWT/OAuth/WS CSWSH, IP-pinned SSRF, N+1/RLS, minor-unit/Decimal math, idempotency, raw-body HMAC.",
    "- **AI / LLM / MCP / CLI / SDK / 3D / Native** -> `ai-agents-cli-native.md`: OWASP LLM Top 10:2025, `maxSteps` + timeout, prompt-injection & `FROZEN_PATHS`, MCP bounds, CLI stdout/stderr, WebGL disposal, Electron/Tauri/Mobile.",
    "- **Infra / CI / Supply Chain** -> `infra-ci-supply-chain.md`: Actions SHA pinning & `${{ }}` safety, non-root pinned Docker, least-privilege IaC, lockfiles, SSR standalone & proxy interlocks, GraphQL depth limits.",
    "- **Security Chains, Web3 & Ledger Invariants** -> `security-chains-and-ledger-invariants.md`: 10 stack-agnostic financial/cryptographic/on-chain & off-chain ledger invariants (EVM `.sol`/`.vy`, Rust/Account VMs, Move `.move`, fiat ledgers), `A->B->C` chains, autonomous hacking-agent defense.",
    "- **Report Template** -> Audit Report Template at the end of `chatgpt-knowledge-playbooks.md` (with Coverage Ledger).",
    "",
    "## 4. Anti-Shallow Cross-Codebase Audit Protocol",
    "- **Map First:** Build a Crown-Jewel, Trust-Boundary (`Unauth -> Auth -> Cross-Tenant -> Webhook/Cron -> Admin/IPC`), and 100% Mutating & Private-Read/Export Entrypoint Inventory plus 3-5 core invariants (never stop at files with scanner hits).",
    "- **Phase 1 (Architecture & Dead Code):** Cross-Layer Contract Parity (`Client <-> DTO <-> Service/ORM <-> DB`), duplicated validators/clients, unused exports/deps, 1:1 settings, unignored `uploads/`, Zod `.partial()` default-injection, empty `catch {}`.",
    "- **Phase 2 (Copy & Slop):** Placeholders, starter titles, debug logs, hardcoded dev/staging URLs, raw `[object Object]`/`NaN`/traces, mixed locales, legacy brand/license hygiene.",
    "- **Phase 3 (Security, Siblings & Chains):** Zero secrets in source/`NEXT_PUBLIC_*`/`VITE_*`/`EXPO_PUBLIC_*`, `.gitignore`, regex/constant/test-fixture triage. Run an **Invariant & Single-Class Sibling Sweep** across HTTP methods/`/v1`/batch routes; synthesize `A->B->C` chains; apply **`ALWAYS REJECTED`** anti-noise calibration (standalone headers, introspection, public uncredentialed CORS, open redirect, self-XSS <= P2) and a **Skeptic Refute Pass** against upstream guards/types/DB constraints.",
    "- **Phase 4 (Playbooks) & Phase 5 (Runtime):** Execute active playbooks; boot compiled app, run 100% discovered tests + read-only lint, dep audit, and `dom-audit`. Emit the **Negative-Space Coverage Ledger** (`Entrypoints Audited X/Y`, `Triaged-Safe Leads`, `Challenger Refutes/Downgrades`, `Untouched Surfaces`).",
    "",
    "## 5. Deterministic 5-Pillar Scoring & Verdict",
    "Score /100 across 5 pillars (P0 -15, P1 -5, P2 -2, P3 -0.5 capped -3 per pillar; floor 0). Verified safe scanner leads may be excluded via `triagedSafe` in `gates.json` with rationale (`>= 8` chars):",
    "- **Build, Types, Tests & Anti-Gaming:** 20 pts",
    "- **Architecture, Duplication & Dead Code:** 15 pts",
    "- **Copy, Placeholders, Slop & Brand Hygiene:** 15 pts",
    "- **Security, Secrets, Data & Reliability:** 25 pts",
    "- **Domain Excellence (Active Playbooks):** 25 pts",
    "",
    "Verdicts: **`BLOCKED`** (any P0, live secret, or red build/type/test gate; capped `<= 69`) | **`NEEDS FIXES`** (0 P0, any P1, failing `lint`/`deps`/`runtime` gate, or `< 85`) | **`SHIP READY`** (0 P0/P1, all gates green, `>= 85`).",
    "",
    "## 6. Severity & 4-Wave Remediation Plan",
    "- **P0 (Blocker):** Red build/tests/types, leaked secret, authz/IDOR/ATO bypass, ledger/client-pricing exploit, unsigned webhook, data corruption, unbounded LLM spend/loop, overflow hiding primary CTA, production placeholders/traces.",
    "- **P1 (High):** N+1/unindexed queries, missing timeouts/idempotency/rate limits, WCAG 2.2 AA failures, missing Loading/Empty/Error states, CWV regressions, unpinned CI actions.",
    "- **P2 (Medium):** Duplication, dead code, token drift, incomplete CLI ergonomics, missing SEO/OG, standalone hardening hygiene.",
    "- **P3 (Polish):** Micro-interactions, spacing rhythm, copy sharpening.",
    "",
    "Fix at canonical trust boundaries in 4 waves: **Wave 1** (P0) -> **Wave 2** (arch/dead code/slop) -> **Wave 3** (domain hardening) -> **Wave 4** (perf/metadata/Stop-Hook re-verification).",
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
      "",
    ].join("\n")
  );
  adapted = replaceCliScriptCalls(adapted);
  adapted = adapted.replace(
    /\[[^\]]+\]\(\.\/references\/([^)\n]+)\)/g,
    (_, file) => `\`references/${file}\` (in \`claude-skill.zip\` / \`chatgpt-knowledge-playbooks.md\`)`
  );
  adapted = adapted.replace(
    /\[[^\]]+\]\(\.\/scripts\/dom-audit-probe\.js\)/g,
    "`scripts/dom-audit-probe.js` (in `claude-skill.zip`, or `npx --yes prodseal dom-audit <url>`)"
  );
  adapted = adapted.replace(
    /\[[^\]]+\]\(\.\/templates\/audit-report-template\.md\)/g,
    "`templates/audit-report-template.md` (in `claude-skill.zip` / `chatgpt-knowledge-playbooks.md`)"
  );
  adapted = adapted.replaceAll("./references/", "references/");
  adapted = adapted.replaceAll("./templates/", "templates/");
  adapted = adapted.replaceAll("./scripts/", "scripts/");

  if (adapted.includes("<SKILL_DIR>")) {
    throw new Error("Claude project instructions still contain unadapted <SKILL_DIR> placeholder");
  }
  return `<!-- Generated from skills/${SKILL_SLUG}/SKILL.md by scripts/build-adapters.mjs. Do not edit directly. -->\n\n${adapted}\n`;
}

function buildKnowledgeBundle(playbooks, reportTemplate) {
  const parts = [
    "# ProdSeal Domain Playbooks & Audit Report Template",
    "",
    "Generated from canonical `skills/prodseal/references/*.md` and `skills/prodseal/templates/audit-report-template.md` for single-file upload into ChatGPT Projects, Custom GPT Knowledge, or Claude Projects.",
  ];
  for (const pb of playbooks) {
    const pbContent = pb.content
      .trim()
      .replace(
        /\[[^\]]+\]\(\.\/(security-chains-and-ledger-invariants\.md)\)/g,
        (_, file) => `\`references/${file}\` (included in this bundle)`
      );
    parts.push("", "---", "", `<!-- Source: references/${pb.name} -->`, "", pbContent);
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
  let webBody = normalizeLf(skillBody);
  webBody = webBody.replace(
    /## 0\. Resolve `<SKILL_DIR>` First[\s\S]*?(?=\n## 1\. Proof Gates)/,
    [
      "## 0. Running ProdSeal in Any Web LLM Chat",
      "",
      "You are executing **ProdSeal** via this self-contained prompt (all 5 domain playbooks and the audit report template are appended below).",
      "",
      "- **Option A (Uploaded Repo Archive / Files):** Inspect manifests, config, and source files directly from the attached repository archive or workspace.",
      "- **Option B (Local CLI Receipt):** Ask the user to run `npx --yes prodseal scan . --format json` (and `npx --yes prodseal dom-audit <url> --format json` for web apps) locally and paste the redacted JSON output.",
      "",
      `Scope: ${meta.description}`,
      "",
    ].join("\n")
  );
  webBody = replaceCliScriptCalls(webBody);
  webBody = webBody.replace(
    /\[[^\]]+\]\(\.\/references\/([^)\n]+)\)/g,
    (_, file) => `\`Playbook: references/${file} (appended below)\``
  );
  webBody = webBody.replace(
    /\[[^\]]+\]\(\.\/scripts\/dom-audit-probe\.js\)/g,
    "`npx --yes prodseal dom-audit <url>`"
  );
  webBody = webBody.replaceAll("`scripts/dom-audit-probe.js`", "`npx --yes prodseal dom-audit <url>`");
  webBody = webBody.replace(
    /\[[^\]]+\]\(\.\/templates\/audit-report-template\.md\)/g,
    "`Audit Report Template (appended at end)`"
  );
  webBody = webBody.replaceAll("./references/", "references/");
  webBody = webBody.replaceAll("./templates/", "templates/");
  webBody = webBody.replaceAll("./scripts/", "scripts/");

  if (webBody.includes("<SKILL_DIR>")) {
    throw new Error("Universal full prompt still contains unadapted <SKILL_DIR> placeholder");
  }

  const headerComment = `<!-- Generated from skills/${SKILL_SLUG}/SKILL.md by scripts/build-adapters.mjs. Do not edit directly. -->`;
  const parts = [
    "# ProdSeal — Universal All-in-One Production-Readiness Audit Prompt",
    "",
    "Paste this single document into any web LLM chat (ChatGPT, Claude, Gemini, DeepSeek) along with your repository archive or `npx --yes prodseal scan . --format json` output.",
    "",
    "---",
    "",
    headerComment,
    "",
    webBody.trim(),
  ];
  for (const pb of playbooks) {
    const pbContent = pb.content
      .trim()
      .replace(
        /\[[^\]]+\]\(\.\/(security-chains-and-ledger-invariants\.md)\)/g,
        (_, file) => `\`Playbook: references/${file} (appended below)\``
      );
    parts.push("", "---", "", `<!-- Playbook: references/${pb.name} -->`, "", pbContent);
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
  const genComment = `<!-- Generated from skills/${SKILL_SLUG}/SKILL.md by scripts/build-adapters.mjs. Do not edit directly. -->`;
  const cursorBody = adaptBodyForStandaloneRule(skillBody, ".cursor/skills/prodseal");
  const copilotBody = adaptBodyForStandaloneRule(skillBody, ".github/skills/prodseal");
  const windsurfBody = adaptBodyForStandaloneRule(skillBody, ".windsurf/skills/prodseal");
  const clineBody = adaptBodyForStandaloneRule(skillBody, ".cline/skills/prodseal");
  const rooBody = adaptBodyForStandaloneRule(skillBody, ".roo/skills/prodseal");
  const continueBody = adaptBodyForStandaloneRule(skillBody, ".agents/skills/prodseal");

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
      cursorBody,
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
      copilotBody,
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
      windsurfBody,
      "",
    ].join("\n"),

    "dist/adapters/cline/prodseal.md": [genComment, "", clineBody, ""].join("\n"),

    "dist/adapters/roo/prodseal.md": [genComment, "", rooBody, ""].join("\n"),

    "dist/adapters/continue/prodseal.md": [
      "---",
      `name: ${SKILL_SLUG}`,
      `description: ${yamlQuote(meta.description)}`,
      "alwaysApply: false",
      "---",
      "",
      genComment,
      "",
      continueBody,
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
