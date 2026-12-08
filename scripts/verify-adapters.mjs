#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  CHATGPT_MAX_CHARS,
  REPO_ROOT,
  RULE_ADAPTER_MAX_BYTES,
  SKILL_DESC_MAX_CHARS,
  SKILL_NAME_MAX_CHARS,
  SKILL_SLUG,
  compileAllArtifacts,
  parseFrontmatter,
  parseZipBuffer,
} from "./build-adapters.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ANTIGRAVITY_ALLOWED_PLUGIN_KEYS = new Set([
  "name",
  "displayName",
  "version",
  "description",
  "logo",
  "suggestedPrompts",
  "author",
  "homepage",
  "repository",
]);

const SKIP_DIRS = new Set([".git", "node_modules"]);
const BINARY_EXTS = new Set([".png", ".jpg", ".jpeg", ".gif", ".ico", ".webp", ".zip", ".tgz", ".wasm", ".pdf"]);

// Constructed dynamically so this verifier script never contains literal user-path substrings.
const HARDCODED_USER_PATH_RE = new RegExp(
  "(?:[A-Za-z]:[/\\\\]" +
    "Us" +
    "ers[/\\\\][A-Za-z0-9._-]+|" +
    "/Us" +
    "ers/[A-Za-z0-9._-]+/|" +
    "/ho" +
    "me/[A-Za-z0-9._-]+/)",
  "g"
);

function toPosix(relPath) {
  return relPath.split(path.sep).join("/");
}

function lexCompare(a, b) {
  return a < b ? -1 : a > b ? 1 : 0;
}

function listFilesRecursive(dir, rootDir, skipDirs = SKIP_DIRS) {
  const results = [];
  if (!fs.existsSync(dir)) return results;
  function walk(current) {
    const entries = fs.readdirSync(current, { withFileTypes: true }).sort((a, b) =>
      lexCompare(a.name, b.name)
    );
    for (const entry of entries) {
      if (entry.isDirectory()) {
        if (skipDirs.has(entry.name)) continue;
        walk(path.join(current, entry.name));
      } else if (entry.isFile()) {
        results.push(toPosix(path.relative(rootDir, path.join(current, entry.name))));
      }
    }
  }
  walk(dir);
  return results;
}

function readJson(repoRoot, relPath, errors) {
  const full = path.join(repoRoot, relPath);
  if (!fs.existsSync(full)) {
    errors.push(`Missing required manifest: ${relPath}`);
    return null;
  }
  try {
    return JSON.parse(fs.readFileSync(full, "utf8"));
  } catch (err) {
    errors.push(`Invalid JSON in ${relPath}: ${err.message}`);
    return null;
  }
}

export function verifyAdapters(repoRoot = REPO_ROOT) {
  const errors = [];
  const checks = [];

  // 1. Validate canonical SKILL.md frontmatter
  const skillMdPath = path.join(repoRoot, "skills", SKILL_SLUG, "SKILL.md");
  if (!fs.existsSync(skillMdPath)) {
    errors.push(`Missing canonical skill file: skills/${SKILL_SLUG}/SKILL.md`);
  } else {
    try {
      const { meta } = parseFrontmatter(fs.readFileSync(skillMdPath, "utf8"));
      if (!meta.name || meta.name !== SKILL_SLUG || meta.name.length > SKILL_NAME_MAX_CHARS || !/^[a-z0-9-]+$/.test(meta.name)) {
        errors.push(`SKILL.md frontmatter "name" invalid: "${meta.name || ""}"`);
      }
      if (!meta.description || meta.description.length > SKILL_DESC_MAX_CHARS) {
        errors.push(
          `SKILL.md frontmatter "description" invalid length: ${(meta.description || "").length} (max ${SKILL_DESC_MAX_CHARS})`
        );
      }
      checks.push(`SKILL.md frontmatter valid (name=${meta.name}, description=${(meta.description || "").length} chars)`);
    } catch (err) {
      errors.push(`SKILL.md frontmatter error: ${err.message}`);
    }
  }

  // 2. Validate manifests, version sync, and Gemini CLI root trap
  const pkg = readJson(repoRoot, "package.json", errors);
  const agPlugin = readJson(repoRoot, "plugin.json", errors);
  const claudePlugin = readJson(repoRoot, ".claude-plugin/plugin.json", errors);
  const claudeMarket = readJson(repoRoot, ".claude-plugin/marketplace.json", errors);
  const geminiExt = readJson(repoRoot, "gemini-extension.json", errors);

  if (pkg) {
    if (pkg.dependencies && Object.keys(pkg.dependencies).length > 0) {
      errors.push("package.json must have ZERO runtime dependencies");
    }
    const expectedVersion = pkg.version;
    const versionTargets = [
      ["plugin.json", agPlugin?.version],
      [".claude-plugin/plugin.json", claudePlugin?.version],
      [".claude-plugin/marketplace.json", claudeMarket?.plugins?.[0]?.version],
      ["gemini-extension.json", geminiExt?.version],
    ];
    for (const [label, ver] of versionTargets) {
      if (ver !== expectedVersion) {
        errors.push(`Version drift in ${label}: expected "${expectedVersion}", got "${ver || ""}"`);
      }
    }
    checks.push(`Manifest versions synchronized at v${expectedVersion}`);
  }

  if (agPlugin) {
    const unknownKeys = Object.keys(agPlugin).filter((k) => !ANTIGRAVITY_ALLOWED_PLUGIN_KEYS.has(k));
    if (unknownKeys.length > 0) {
      errors.push(`plugin.json has non-standard Antigravity keys: ${unknownKeys.join(", ")}`);
    }
    if (agPlugin.logo !== "assets/logo.svg") {
      errors.push(`plugin.json logo must be "assets/logo.svg" (got "${agPlugin.logo || ""}")`);
    }
    if (!Array.isArray(agPlugin.suggestedPrompts) || agPlugin.suggestedPrompts.length !== 3) {
      errors.push("plugin.json suggestedPrompts must be an array of 3 prompts");
    }
    checks.push("Antigravity plugin.json strict schema valid");
  }

  if (fs.existsSync(path.join(repoRoot, "GEMINI.md"))) {
    errors.push("Root GEMINI.md must NOT exist (causes eager context bloat in Gemini CLI extensions)");
  } else {
    checks.push("No root GEMINI.md present (Gemini CLI progressive disclosure preserved)");
  }

  // 3. Recompile artifacts in memory and verify zero drift against dist/
  let compiled = null;
  try {
    compiled = compileAllArtifacts(repoRoot);
  } catch (err) {
    errors.push(`Adapter compilation failed: ${err.message}`);
  }

  if (compiled) {
    const distFiles = listFilesRecursive(path.join(repoRoot, "dist"), repoRoot);
    const distSet = new Set(distFiles);

    for (const [relPath, expectedBuf] of compiled.entries()) {
      const diskPath = path.join(repoRoot, relPath);
      if (!fs.existsSync(diskPath)) {
        errors.push(`Missing compiled artifact on disk: ${relPath} (run "node scripts/build-adapters.mjs")`);
        continue;
      }
      const diskBuf = fs.readFileSync(diskPath);
      if (!diskBuf.equals(expectedBuf)) {
        errors.push(`Artifact drift detected in ${relPath} (run "node scripts/build-adapters.mjs")`);
      }
    }

    for (const relPath of distSet) {
      if (!compiled.has(relPath)) {
        errors.push(`Unexpected stale artifact in dist/: ${relPath}`);
      }
    }

    // 4. Platform size / char ceilings
    const chatGptBuf = compiled.get("dist/chatgpt-project-instructions.md");
    if (chatGptBuf) {
      const charCount = chatGptBuf.toString("utf8").length;
      if (charCount > CHATGPT_MAX_CHARS) {
        errors.push(`dist/chatgpt-project-instructions.md exceeds ${CHATGPT_MAX_CHARS} chars (${charCount})`);
      } else {
        checks.push(`ChatGPT project instructions within budget (${charCount}/${CHATGPT_MAX_CHARS} chars)`);
      }
    }

    let maxRuleBytes = 0;
    for (const [relPath, buf] of compiled.entries()) {
      if (relPath.startsWith("dist/adapters/")) {
        if (buf.length > maxRuleBytes) maxRuleBytes = buf.length;
        if (buf.length > RULE_ADAPTER_MAX_BYTES) {
          errors.push(`${relPath} exceeds ${RULE_ADAPTER_MAX_BYTES} bytes (${buf.length} bytes)`);
        }
      }
    }
    checks.push(`All workspace rule adapters within budget (max ${maxRuleBytes}/${RULE_ADAPTER_MAX_BYTES} bytes)`);

    // 5. Verify ZIP integrity & mandatory top-level prodseal/ folder prefix
    const zipBuf = compiled.get("dist/claude-skill.zip");
    if (zipBuf) {
      try {
        const parsed = parseZipBuffer(zipBuf);
        if (parsed.entries.length === 0) {
          errors.push("dist/claude-skill.zip contains zero entries");
        }
        let hasSkillMd = false;
        let prevName = "";
        for (const entry of parsed.entries) {
          if (!entry.name.startsWith(`${SKILL_SLUG}/`)) {
            errors.push(`ZIP entry missing mandatory "${SKILL_SLUG}/" top-level folder prefix: ${entry.name}`);
          }
          if (entry.name.includes("\\")) {
            errors.push(`ZIP entry contains backslash path separator: ${entry.name}`);
          }
          if (prevName && entry.name < prevName) {
            errors.push(`ZIP entries are not lexicographically sorted (${entry.name} after ${prevName})`);
          }
          prevName = entry.name;
          if (entry.name === `${SKILL_SLUG}/SKILL.md`) {
            hasSkillMd = true;
          }
        }
        if (!hasSkillMd) {
          errors.push(`dist/claude-skill.zip missing "${SKILL_SLUG}/SKILL.md"`);
        }
        checks.push(`dist/claude-skill.zip verified (${parsed.entries.length} entries, CRC-32 + ${SKILL_SLUG}/ prefix OK)`);
      } catch (err) {
        errors.push(`dist/claude-skill.zip integrity check failed: ${err.message}`);
      }
    }
  }

  // 6. Verify ZERO hardcoded user paths across the entire repository
  const allRepoFiles = listFilesRecursive(repoRoot, repoRoot);
  const pathLeaks = [];
  for (const relPath of allRepoFiles) {
    const ext = path.extname(relPath).toLowerCase();
    if (BINARY_EXTS.has(ext)) continue;
    const full = path.join(repoRoot, relPath);
    const raw = fs.readFileSync(full);
    if (raw.includes(0)) continue;
    const text = raw.toString("utf8");
    const lines = text.split(/\r?\n/);
    for (let idx = 0; idx < lines.length; idx += 1) {
      HARDCODED_USER_PATH_RE.lastIndex = 0;
      const match = HARDCODED_USER_PATH_RE.exec(lines[idx]);
      if (match) {
        pathLeaks.push(`${relPath}:${idx + 1} (${match[0]})`);
      }
    }
  }
  if (pathLeaks.length > 0) {
    errors.push(`Hardcoded machine/user paths detected:\n  - ${pathLeaks.join("\n  - ")}`);
  } else {
    checks.push(`Zero hardcoded machine/user paths across ${allRepoFiles.length} repository files`);
  }

  return {
    ok: errors.length === 0,
    checks,
    errors,
  };
}

const isDirectExecution =
  process.argv[1] &&
  path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));

if (isDirectExecution) {
  const args = process.argv.slice(2);
  if (args.includes("-h") || args.includes("--help")) {
    process.stdout.write(
      [
        "Usage: node scripts/verify-adapters.mjs [--check] [--json]",
        "",
        "Verifies compiled dist/ adapters, platform byte/char ceilings, ZIP integrity,",
        "manifest version sync, and zero hardcoded user paths.",
        "",
      ].join("\n")
    );
    process.exit(0);
  }

  const jsonMode = args.includes("--json");
  const result = verifyAdapters(REPO_ROOT);

  if (jsonMode) {
    process.stdout.write(`${JSON.stringify(result, null, 2)}\n`);
  } else if (result.ok) {
    process.stdout.write("ProdSeal adapter verification PASSED:\n");
    for (const c of result.checks) {
      process.stdout.write(`  [OK] ${c}\n`);
    }
  } else {
    process.stderr.write("ProdSeal adapter verification FAILED:\n");
    for (const c of result.checks) {
      process.stderr.write(`  [OK] ${c}\n`);
    }
    for (const e of result.errors) {
      process.stderr.write(`  [FAIL] ${e}\n`);
    }
  }

  if (!result.ok) {
    process.exitCode = 1;
  }
}
