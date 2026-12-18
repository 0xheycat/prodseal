#!/usr/bin/env node
/**
 * ProdSeal Deterministic Multi-Domain Preflight Scanner
 * Zero runtime dependencies (Node.js >= 20 built-ins only).
 * Cross-platform (Windows / macOS / Linux).
 *
 * SECURITY INVARIANT: Pre-bucket secret redaction runs FIRST on every line.
 * Raw secret spans and database credentials are NEVER emitted to any bucket,
 * stdout, JSON, Markdown, SARIF, or baseline file.
 */

import { execFileSync } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  ASSET_EXTS, BUCKETS, CODE_EXTS, CODE_GATE_PATTERNS, CODE_SECURITY_SINKS,
  CODE_SLOP_PATTERNS, COMMENT_GATE_PATTERNS, COMMENT_TODO_RE, DEFAULT_IGNORE_DIRS,
  GHA_SHA40_RE, GHA_UNTRUSTED_EXPR_RE, GHA_USES_RE, HASH_COMMENT_EXTS, JS_LIKE_EXTS,
  NO_REGEX_SLOP_PATTERNS, RAW_SECURITY_SINKS, RULES_CATALOG, SEVERITIES, SKIP_FILES,
  TERRAFORM_INSECURE_RE, UI_EXTS, UI_TRAP_PATTERNS, buildLineOffsets, compileIgnoreRules,
  getRuleMeta, indexToLineNumber, isPathIgnored, isPlaceholderSecretValue,
  matchesSuppression, parseSuppressionLine, redactLineSecrets, sanitizeOutputDetail,
  stripHashCommentSource, stripJsLikeSource,
} from "./rules-catalog.mjs";
import {
  EXTRA_MANIFEST_PARENTS, analyzeNativeCodeLine, analyzePolyglotSecurity,
  analyzeXamlFile, analyzeZodPartialDefaults, createTestInventory, detectDotNetManifests,
  detectExtraManifestStacks, detectStacksFromScannedFile, detectWeb3OrAuthFromNpm,
  detectWeb3OrAuthFromText, finalizeTestInventory, isUnignoredUploadsDir, recordTestFile,
  scanPackageJsonScripts,
} from "./domain-analyzers.mjs";

export { compileIgnoreRules, isPathIgnored, redactLineSecrets };

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SCANNER_VERSION = readScannerVersion();
const MAX_DISPLAY_PER_BUCKET = 60;

function readScannerVersion() {
  try {
    const pkgPath = path.resolve(__dirname, "..", "..", "..", "package.json");
    if (fs.existsSync(pkgPath)) {
      const pkg = JSON.parse(fs.readFileSync(pkgPath, "utf8"));
      if (pkg && typeof pkg.version === "string") return pkg.version;
    }
  } catch {
    return "1.2.0";
  }
  return "1.2.0";
}

function compareCodepoint(a, b) {
  return a < b ? -1 : a > b ? 1 : 0;
}

function normalizePathKey(p) {
  const resolved = path.resolve(p);
  return process.platform === "win32" ? resolved.toLowerCase() : resolved;
}

function samePath(a, b) {
  return Boolean(a && b) && normalizePathKey(a) === normalizePathKey(b);
}

function toPosix(p) {
  return p.split(path.sep).join("/");
}

function isBinaryBuffer(buf) {
  const limit = Math.min(buf.length, 8192);
  for (let i = 0; i < limit; i += 1) {
    if (buf[i] === 0) return true;
  }
  return false;
}

function isTestOrConfigFile(rel) {
  return (
    /(^|\/)(__tests__|tests?|spec|specs|e2e|fixtures?|mocks?|cypress|playwright)(\/|$)/i.test(rel) ||
    /\.(test|spec|stories|story)\.[a-z0-9]+$/i.test(rel) ||
    /(^|\/)(?:test_[^/]+\.py|[^/]+_test\.(?:go|py)|conftest\.py|[^/]+Test\.(?:java|kt|cs))$/i.test(rel) ||
    /(^|\/)(vite|vitest|jest|playwright|next|nuxt|astro|tailwind|eslint|biome|tsup|rollup|webpack|postcss|babel)\.config\./i.test(rel)
  );
}

function isCliEntrypointFile(rel, firstLine, hasCliArchetype) {
  if (firstLine && firstLine.startsWith("#!")) return true;
  if (/(^|\/)(bin|scripts|cli)\//i.test(rel)) return true;
  return Boolean(hasCliArchetype && /(^|\/)(cli|main|index)\.[cm]?[jt]s$/i.test(rel));
}

function isEnvTemplateName(name) {
  return /^\.env(?:\.[^/]+)?$/i.test(name) && /(example|sample|template|dist)/i.test(name);
}

function isLiveEnvFileName(name) {
  if (/^\.dev\.vars(?:\.[^/]+)?$/i.test(name)) return !/(example|sample|template)/i.test(name);
  return /^\.env(?:\.[^/]+)?$/i.test(name) && !isEnvTemplateName(name);
}

function isDockerfileName(name) {
  return /^Dockerfile(?:\.[^/]+)?$/i.test(name) || /\.dockerfile$/i.test(name);
}

function isGhaWorkflowRel(rel) {
  return /^\.github\/workflows\/[^/]+\.ya?ml$/i.test(rel) || /(^|\/)action\.ya?ml$/i.test(rel);
}

// --- Monorepo Manifest & Archetype Detection ---

function discoverManifestDirs(rootDir, ignoreRules) {
  const dirs = [rootDir];
  for (const parent of ["apps", "packages", "services", "crates", "libs", "modules", "workers", ...EXTRA_MANIFEST_PARENTS]) {
    const parentAbs = path.join(rootDir, parent);
    if (!fs.existsSync(parentAbs) || isPathIgnored(parent, true, ignoreRules)) continue;
    let entries;
    try {
      if (!fs.statSync(parentAbs).isDirectory()) continue;
      entries = fs.readdirSync(parentAbs, { withFileTypes: true });
    } catch {
      continue;
    }
    entries.sort((a, b) => compareCodepoint(a.name, b.name));
    for (const entry of entries) {
      if (!entry.isDirectory() || DEFAULT_IGNORE_DIRS.has(entry.name)) continue;
      const rel = `${parent}/${entry.name}`;
      if (!isPathIgnored(rel, true, ignoreRules)) dirs.push(path.join(parentAbs, entry.name));
    }
  }
  return dirs;
}

function detectStacksAndArchetypes(targetDir, ignoreRules, recordFn) {
  const archetypes = new Set();
  const stacks = new Set();
  const playbooks = new Set();
  const workspaces = [];
  let hasAuthSignal = false;
  const addTag = (arch, pb, stack) => {
    if (arch) archetypes.add(arch);
    if (pb) playbooks.add(pb);
    if (stack) stacks.add(stack);
  };

  for (const dir of discoverManifestDirs(targetDir, ignoreRules)) {
    const relPrefix = dir === targetDir ? "" : toPosix(path.relative(targetDir, dir));
    const existsIn = (name) => fs.existsSync(path.join(dir, name));
    const anyExists = (names) => names.some(existsIn);
    const locFor = (name) => (relPrefix ? `${relPrefix}/${name}` : name);

    if (relPrefix && anyExists(["package.json", "pyproject.toml", "Cargo.toml", "go.mod", "pom.xml", "build.gradle.kts", "foundry.toml", "Anchor.toml", "Move.toml"])) {
      workspaces.push(relPrefix);
    }

    if (existsIn("package.json")) {
      let pkg = null;
      let pkgRaw = "";
      try {
        pkgRaw = fs.readFileSync(path.join(dir, "package.json"), "utf8");
        pkg = JSON.parse(pkgRaw);
      } catch {
        recordFn("architecture_hygiene", { rule: "invalid-package-json", location: `${locFor("package.json")}:L1`, detail: "Failed to parse package.json" });
      }
      if (pkg) {
        scanPackageJsonScripts(pkg, pkgRaw, locFor, recordFn);
        const deps = Object.keys({ ...(pkg.dependencies || {}), ...(pkg.devDependencies || {}), ...(pkg.peerDependencies || {}) });
        const hasDep = (re) => deps.some((d) => re.test(d));
        if (hasDep(/^(react|react-dom|next|vue|nuxt|svelte|@sveltejs\/|astro|solid-js|@angular\/core|tailwindcss)$/) || existsIn("index.html")) addTag("web-ui", "references/ui-ux-and-web.md", "Web/Frontend UI");
        if (hasDep(/^(three|@react-three\/fiber|@react-three\/drei|pixi\.js|phaser|babylonjs)$/)) addTag("3d-interactive", "references/ai-agents-cli-native.md", "3D / Canvas / WebGL");
        if (hasDep(/^(express|fastify|hono|koa|@nestjs\/core|@trpc\/server|prisma|@prisma\/client|drizzle-orm|pg|mysql2|mongoose|firebase-admin|@supabase\/supabase-js|@neondatabase\/serverless|graphql|@apollo\/server)$/)) addTag("backend-data", "references/backend-data-commerce.md", "Backend / API / Database / Serverless");
        if (hasDep(/^(stripe|@adyen\/|@paypal\/|@paddle\/|razorpay|midtrans-client|xendit-node|@lemonsqueezy\/|shopify|braintree|square|paystack|flutterwave|checkout)/)) addTag("commerce-payments", "references/backend-data-commerce.md", "Commerce / Payments");
        if (hasDep(/^(openai|@anthropic-ai\/sdk|@google\/genai|@google\/generative-ai|ai|@ai-sdk\/|langchain|@langchain\/|@modelcontextprotocol\/sdk|mastra|agents)$/)) addTag("ai-agent-mcp", "references/ai-agents-cli-native.md", "AI Agent / LLM / MCP");
        if (pkg.bin || hasDep(/^(commander|cac|yargs|citty|oclif|inquirer|@clack\/prompts)$/)) addTag("cli-sdk", "references/ai-agents-cli-native.md", "CLI / SDK");
        if (hasDep(/^(electron|@tauri-apps\/api|react-native|expo|@capacitor\/core)$/)) {
          addTag("native-desktop-mobile", "references/ai-agents-cli-native.md", "Desktop / Mobile Native or Hybrid");
          playbooks.add("references/ui-ux-and-web.md");
        }
        if (detectWeb3OrAuthFromNpm(deps, addTag)) hasAuthSignal = true;
      }
    }

    if (anyExists(["wrangler.toml", "wrangler.json", "wrangler.jsonc", "netlify.toml", "firebase.json"])) addTag("backend-data", "references/backend-data-commerce.md", "Backend / API / Database / Serverless");
    if (anyExists(["src-tauri/tauri.conf.json", "tauri.conf.json", "android", "ios", "Package.swift"])) addTag("native-desktop-mobile", "references/ai-agents-cli-native.md", "Desktop / Mobile Native or Hybrid");
    if (anyExists(["pyproject.toml", "requirements.txt"])) {
      stacks.add("Python");
      const pyText = ["pyproject.toml", "requirements.txt"].map((f) => (existsIn(f) ? fs.readFileSync(path.join(dir, f), "utf8") : "")).join("\n");
      if (/(fastapi|flask|django|sqlalchemy|psycopg|asyncpg|celery)/i.test(pyText)) addTag("backend-data", "references/backend-data-commerce.md");
      if (/(openai|anthropic|google-genai|langchain|langgraph|crewai|mcp|fastmcp|adk)/i.test(pyText)) addTag("ai-agent-mcp", "references/ai-agents-cli-native.md");
      if (/(typer|click|argparse|rich)/i.test(pyText)) addTag("cli-sdk", "references/ai-agents-cli-native.md");
      if (detectWeb3OrAuthFromText(pyText, addTag)) hasAuthSignal = true;
    }
    if (existsIn("Cargo.toml")) addTag("cli-sdk", "references/ai-agents-cli-native.md", "Rust");
    if (existsIn("go.mod")) addTag("backend-data", "references/backend-data-commerce.md", "Go");
    if (anyExists(["pom.xml", "build.gradle", "build.gradle.kts"])) addTag("backend-data", "references/backend-data-commerce.md", "Java / Kotlin");
    if (existsIn("Gemfile")) addTag("backend-data", "references/backend-data-commerce.md", "Ruby");
    if (existsIn("composer.json")) addTag("backend-data", "references/backend-data-commerce.md", "PHP");
    detectDotNetManifests(dir, relPrefix, addTag, workspaces);
    if (detectExtraManifestStacks(dir, existsIn, anyExists, addTag)) hasAuthSignal = true;
    if (anyExists([".github/workflows", "Dockerfile", "docker-compose.yml", "docker-compose.yaml", "action.yml", "action.yaml", "terraform", "main.tf"])) {
      addTag("infra-ci-supply-chain", "references/infra-ci-supply-chain.md", "Infrastructure / CI / Supply Chain");
    }
  }

  return {
    hasCliArchetype: archetypes.has("cli-sdk"),
    addTag,
    finalize() {
      if (archetypes.has("commerce-payments") && (archetypes.has("backend-data") || hasAuthSignal)) {
        playbooks.add("references/security-chains-and-ledger-invariants.md");
      }
      return {
        archetypes: Array.from(archetypes).sort(compareCodepoint),
        detectedStacks: stacks.size > 0 ? Array.from(stacks).sort(compareCodepoint) : ["General Codebase"],
        recommendedPlaybooks: Array.from(playbooks).sort(compareCodepoint),
        workspaces: workspaces.sort(compareCodepoint),
      };
    },
  };
}

function findGitTrackedEnvFiles(targetDir) {
  if (!fs.existsSync(path.join(targetDir, ".git"))) return [];
  try {
    const out = execFileSync("git", ["ls-files", "-z"], {
      cwd: targetDir,
      encoding: "utf8",
      timeout: 3000,
      stdio: ["ignore", "pipe", "ignore"],
    });
    return out
      .split("\0")
      .filter((rel) => rel && isLiveEnvFileName(path.posix.basename(rel)))
      .sort(compareCodepoint);
  } catch {
    return [];
  }
}

function computeFingerprint(rule, location, bucket, detail) {
  const fileOnly = String(location || "").replace(/:L\d+(?:-L\d+)?$/, "");
  const normalized = String(detail || "").replace(/\s+/g, " ").trim().slice(0, 80);
  return crypto
    .createHash("sha256")
    .update(`${rule}|${fileOnly}|${bucket}|${normalized}`)
    .digest("hex")
    .slice(0, 16);
}

// --- Core Engine: scanRepo(targetDir, options) ---

export function scanRepo(targetInput = process.cwd(), options = {}) {
  const absTarget = path.resolve(targetInput);
  if (!fs.existsSync(absTarget)) {
    throw new Error(`Target path does not exist: ${targetInput}`);
  }

  const isSingleFile = fs.statSync(absTarget).isFile();
  const rootDir = isSingleFile ? path.dirname(absTarget) : absTarget;
  const extraIgnoreGlobs = Array.isArray(options.ignore) ? options.ignore : [];
  const saveBaselinePath = options.saveBaseline ? path.resolve(options.saveBaseline) : null;
  const compareBaselinePath = options.compareBaseline ? path.resolve(options.compareBaseline) : null;
  const sarifOutPath = options.sarifOut ? path.resolve(options.sarifOut) : null;
  const markdownOutPath = options.markdownOut ? path.resolve(options.markdownOut) : null;
  const jsonOutPath = options.jsonOut ? path.resolve(options.jsonOut) : null;

  const rootGitignoreRules = fs.existsSync(path.join(rootDir, ".gitignore"))
    ? compileIgnoreRules(fs.readFileSync(path.join(rootDir, ".gitignore"), "utf8"), "")
    : [];
  const walkIgnoreRules = [...rootGitignoreRules];
  for (const extraFile of [".prodsealignore", ".auditignore"]) {
    const p = path.join(rootDir, extraFile);
    if (fs.existsSync(p)) walkIgnoreRules.push(...compileIgnoreRules(fs.readFileSync(p, "utf8"), ""));
  }
  if (extraIgnoreGlobs.length > 0) {
    walkIgnoreRules.push(...compileIgnoreRules(extraIgnoreGlobs.join("\n"), ""));
  }

  const findings = Object.fromEntries(BUCKETS.map((b) => [b, []]));
  const counts = { totalFilesScanned: 0, totalFindings: 0, ...Object.fromEntries(BUCKETS.map((b) => [b, 0])) };
  const severityCounts = Object.fromEntries(SEVERITIES.map((s) => [s, 0]));
  const suppressions = [];
  const testInventory = createTestInventory();

  function record(bucket, item, supCtx = null) {
    if (supCtx && matchesSuppression(supCtx.directive, item.rule)) {
      suppressions.push({
        rule: item.rule,
        bucket,
        location: item.location,
        reason: supCtx.directive.reason,
        directiveLine: supCtx.directiveLine,
      });
      return;
    }
    const meta = getRuleMeta(item.rule);
    const safeDetail = sanitizeOutputDetail(item.detail);
    const fingerprint = computeFingerprint(item.rule, item.location, bucket, safeDetail);
    counts[bucket] += 1;
    counts.totalFindings += 1;
    severityCounts[meta.severity] = (severityCounts[meta.severity] || 0) + 1;
    findings[bucket].push({
      rule: item.rule,
      bucket,
      severity: meta.severity,
      pillar: meta.pillar,
      location: item.location,
      detail: safeDetail,
      fingerprint,
      owasp: meta.owasp,
      cwe: meta.cwe,
      wcag: meta.wcag,
    });
  }

  const stackCollector = isSingleFile
    ? null
    : detectStacksAndArchetypes(rootDir, walkIgnoreRules, (b, item) => record(b, item));
  const hasCliArchetype = stackCollector ? stackCollector.hasCliArchetype : false;
  let manifestWorkspaces = [];
  if (stackCollector) manifestWorkspaces = stackCollector.finalize().workspaces;

  if (!isSingleFile) {
    for (const relEnv of findGitTrackedEnvFiles(rootDir)) {
      record("secrets_and_env", {
        rule: "env-tracked-in-git",
        location: `${relEnv}:L1`,
        detail: "[REDACTED:env-tracked-in-git] Live environment file is tracked in Git index",
      });
    }
  }

  function scanDockerfile(rawLines, relPosix) {
    let hasNonRootUser = false;
    let sawFrom = false;
    for (let idx = 0; idx < rawLines.length; idx += 1) {
      const line = rawLines[idx].trim();
      if (!line || line.startsWith("#")) continue;
      const prevDir = idx > 0 ? parseSuppressionLine(rawLines[idx - 1]) : null;
      const supCtx = prevDir ? { directive: prevDir, directiveLine: idx } : null;

      const fromMatch = /^FROM\s+(?:--platform=\S+\s+)?([^\s]+)/i.exec(line);
      if (fromMatch) {
        sawFrom = true;
        hasNonRootUser = false;
        const img = fromMatch[1];
        if (img.toLowerCase() !== "scratch" && !img.includes("@sha256:") && !img.startsWith("$") && (/:latest$/i.test(img) || !img.includes(":"))) {
          record("security_sinks", {
            rule: "dockerfile-latest-tag",
            location: `${relPosix}:L${idx + 1}`,
            detail: `Base image "${img}" is unpinned or uses mutable :latest tag`,
          }, supCtx);
        }
      }
      const userMatch = /^USER\s+([^\s]+)/i.exec(line);
      if (userMatch) {
        const u = userMatch[1].split(":")[0].toLowerCase();
        if (u === "root" || u === "0") {
          hasNonRootUser = false;
          record("security_sinks", {
            rule: "dockerfile-root-user",
            location: `${relPosix}:L${idx + 1}`,
            detail: "Dockerfile explicitly switches to root user",
          }, supCtx);
        } else {
          hasNonRootUser = true;
        }
      }
    }
    if (sawFrom && !hasNonRootUser) {
      record("security_sinks", {
        rule: "dockerfile-root-user",
        location: `${relPosix}:L1`,
        detail: "Dockerfile final stage has no non-root USER instruction",
      });
    }
  }

  function scanEnvTemplate(rawLines, relPosix, fileName) {
    for (let idx = 0; idx < rawLines.length; idx += 1) {
      const line = rawLines[idx];
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#")) continue;
      const prevDir = idx > 0 ? parseSuppressionLine(rawLines[idx - 1]) : null;
      const supCtx = prevDir ? { directive: prevDir, directiveLine: idx } : null;
      const secretCheck = redactLineSecrets(line, { isEnvTemplate: true });

      for (const ruleId of secretCheck.matchedRules) {
        record("secrets_and_env", {
          rule: ruleId,
          location: `${relPosix}:L${idx + 1}`,
          detail: `[REDACTED:${ruleId}] Live secret value committed inside ${fileName}`,
        }, supCtx);
      }

      if (!secretCheck.hasSecret) {
        const kv = /^(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/.exec(trimmed);
        if (!kv) continue;
        const envKey = kv[1];
        const envVal = kv[2].replace(/\s+#.*$/, "").trim().replace(/^['"`]|['"`]$/g, "");
        const sensitiveKey = /(?:SECRET|TOKEN|API_KEY|PRIVATE_KEY|PASSWORD|PASSWD|ACCESS_KEY|WEBHOOK_SECRET|AUTH_KEY|SIGNING_KEY)/i.test(envKey);
        if (sensitiveKey && envVal.length >= 16 && !isPlaceholderSecretValue(envVal)) {
          const mixed = /[a-z]/.test(envVal) && /[A-Z0-9_-]/.test(envVal) && !/^[a-z_]+$/.test(envVal);
          if (mixed) {
            record("secrets_and_env", {
              rule: "env-template-live-secret",
              location: `${relPosix}:L${idx + 1}`,
              detail: `[REDACTED:env-template-live-secret] Non-placeholder value for ${envKey} in ${fileName}`,
            }, supCtx);
          }
        }
      }
    }
  }

  function scanFile(fullPath, relPosix, activeGitignoreRules) {
    const fileName = path.basename(fullPath);
    if (
      samePath(fullPath, saveBaselinePath) || samePath(fullPath, compareBaselinePath) ||
      samePath(fullPath, sarifOutPath) || samePath(fullPath, markdownOutPath) || samePath(fullPath, jsonOutPath) ||
      /audit-baseline.*\.json$/i.test(fileName) || SKIP_FILES.has(fileName) ||
      relPosix.endsWith(".min.js") || relPosix.endsWith(".min.css")
    ) {
      return;
    }

    if (/\.(bak|orig|old)$/i.test(fileName) || /(^Copy of |-old\.|_backup\.)/i.test(fileName)) {
      record("architecture_hygiene", {
        rule: "stale-backup-file",
        location: relPosix,
        detail: "Backup or duplicate file committed to repository",
      });
      return;
    }

    if (isLiveEnvFileName(fileName)) {
      if (!isPathIgnored(relPosix, false, activeGitignoreRules)) {
        record("secrets_and_env", {
          rule: "env-not-gitignored",
          location: `${relPosix}:L1`,
          detail: `[REDACTED:env-not-gitignored] ${relPosix} exists but is not ignored by .gitignore`,
        });
      }
      return;
    }

    let stat;
    try {
      stat = fs.statSync(fullPath);
    } catch {
      return;
    }

    const ext = path.extname(fileName).toLowerCase();
    if (ASSET_EXTS.has(ext)) {
      const kb = Math.round(stat.size / 1024);
      const isOg = /(?:^|\/)(?:social-preview|og-image|opengraph-image|twitter-image)\.(?:png|jpe?g)$/i.test(relPosix);
      const hardLimit = isOg ? 1024 : 300;
      if (kb > hardLimit) {
        record("oversized_assets", {
          rule: "asset-over-300kb",
          location: relPosix,
          detail: `${kb} KB (${ext}) exceeds ${hardLimit} KB asset budget`,
        });
      } else if (!isOg && (ext === ".png" || ext === ".jpg" || ext === ".jpeg") && kb > 180) {
        record("oversized_assets", {
          rule: "unoptimized-raster-over-180kb",
          location: relPosix,
          detail: `${kb} KB (${ext}) raster candidate for WebP/AVIF conversion`,
        });
      }
      return;
    }

    const isEnvTemplate = isEnvTemplateName(fileName);
    const isDockerfile = isDockerfileName(fileName);
    const isGha = isGhaWorkflowRel(relPosix);
    const isMarkdown = ext === ".md" || ext === ".mdx";
    const isConfigText = /\.(json|jsonc|toml|ya?ml)$/i.test(fileName) && stat.size < 512 * 1024;
    const isCode = CODE_EXTS.has(ext) || isDockerfile;

    if ((!isCode && !isConfigText && !isEnvTemplate && !isMarkdown) || stat.size > 2 * 1024 * 1024) return;

    let rawBuf;
    try {
      rawBuf = fs.readFileSync(fullPath);
    } catch {
      return;
    }
    if (isBinaryBuffer(rawBuf)) return;

    counts.totalFilesScanned += 1;
    const content = rawBuf.toString("utf8");
    const rawLines = content.split(/\r?\n/);

    if (isMarkdown) {
      for (let idx = 0; idx < rawLines.length; idx += 1) {
        const line = rawLines[idx];
        if (line.length > 2000) continue;
        const prevDir = idx > 0 ? parseSuppressionLine(rawLines[idx - 1]) : null;
        const supCtx = prevDir ? { directive: prevDir, directiveLine: idx } : null;
        const sc = redactLineSecrets(line, { isEnvTemplate: true });
        for (const ruleId of sc.matchedRules) {
          if (ruleId === "client-exposed-sensitive-env" || ruleId === "hardcoded-secret-assignment") continue;
          record("secrets_and_env", {
            rule: ruleId,
            location: `${relPosix}:L${idx + 1}`,
            detail: `[REDACTED:${ruleId}] Potential secret credential detected in documentation`,
          }, supCtx);
        }
      }
      return;
    }

    if (isEnvTemplate) {
      scanEnvTemplate(rawLines, relPosix, fileName);
      return;
    }

    const testOrCfg = isTestOrConfigFile(relPosix);
    if (stackCollector && !testOrCfg) {
      detectStacksFromScannedFile(fileName, ext, stackCollector.addTag);
    }
    const isUi = UI_EXTS.has(ext);
    const isCliFile = isCliEntrypointFile(relPosix, rawLines[0] || "", hasCliArchetype);

    if (isCode && !testOrCfg && rawLines.length > 1200) {
      record("architecture_hygiene", {
        rule: "large-module-over-1200-loc",
        location: `${relPosix}:L1-L${rawLines.length}`,
        detail: `${rawLines.length} lines — consider splitting responsibilities`,
      });
    }

    const stripped = JS_LIKE_EXTS.has(ext)
      ? stripJsLikeSource(content, ext)
      : HASH_COMMENT_EXTS.has(ext) || isDockerfile || isGha
        ? stripHashCommentSource(content)
        : { codeLines: rawLines, commentLines: rawLines.map(() => ""), noRegexLines: rawLines, catchSearchText: "" };

    if (JS_LIKE_EXTS.has(ext) && stripped.catchSearchText) {
      const offsets = buildLineOffsets(stripped.catchSearchText);
      const re = /\bcatch\s*(?:\([^)]*\))?\s*\{\s*\}/g;
      let m;
      while ((m = re.exec(stripped.catchSearchText)) !== null) {
        const lineNum = indexToLineNumber(offsets, m.index);
        const prevDir = lineNum > 1 ? parseSuppressionLine(rawLines[lineNum - 2]) : null;
        record("gate_bypasses", {
          rule: "swallowed-empty-catch",
          location: `${relPosix}:L${lineNum}`,
          detail: "Empty or comment-only catch block swallows runtime failures silently",
        }, prevDir ? { directive: prevDir, directiveLine: lineNum - 1 } : null);
      }
    }

    if (ext === ".py") {
      const offsets = buildLineOffsets(content);
      const re = /^[ \t]*except\b[^:\n]*:[ \t]*(?:pass\b|(?:#[^\n]*)?\r?\n[ \t]+pass\b)/gm;
      let m;
      while ((m = re.exec(content)) !== null) {
        const lineNum = indexToLineNumber(offsets, m.index);
        const prevDir = lineNum > 1 ? parseSuppressionLine(rawLines[lineNum - 2]) : null;
        record("gate_bypasses", {
          rule: "swallowed-empty-catch",
          location: `${relPosix}:L${lineNum}`,
          detail: "Python except: pass block swallows exceptions silently",
        }, prevDir ? { directive: prevDir, directiveLine: lineNum - 1 } : null);
      }
    }

    if (isDockerfile && !testOrCfg) scanDockerfile(rawLines, relPosix);
    if (ext === ".xaml" && !testOrCfg) analyzeXamlFile(rawLines, relPosix, parseSuppressionLine, record);
    if (!testOrCfg && /\.[cm]?[jt]sx?$/.test(ext)) analyzeZodPartialDefaults(content, stripped.codeLines, rawLines, relPosix, parseSuppressionLine, record);
    if ((isCode || isConfigText) && !testOrCfg) {
      analyzePolyglotSecurity({
        ext, relPosix, content, rawLines, codeLines: stripped.codeLines,
        noRegexLines: stripped.noRegexLines, isCode, isConfigText, isDockerfile, isGha,
        parseSuppressionLine, recordFn: record,
      });
    }

    let inReducedMotion = false;
    let reducedDepth = 0;
    let inGhaRun = false;
    let ghaIndent = 0;

    for (let idx = 0; idx < rawLines.length; idx += 1) {
      const rawLine = rawLines[idx];
      if (rawLine.length > 1500) continue;
      const loc = `${relPosix}:L${idx + 1}`;
      const prevDir = idx > 0 ? parseSuppressionLine(rawLines[idx - 1]) : null;
      const supCtx = prevDir ? { directive: prevDir, directiveLine: idx } : null;

      // STEP A: Pre-bucket secret redaction FIRST (CRITICAL P0 INVARIANT)
      const secretRes = redactLineSecrets(rawLine, { isEnvTemplate: false, isTestFile: testOrCfg });
      const safeSnippet = secretRes.redactedLine.trim().slice(0, 110);
      for (const ruleId of secretRes.matchedRules) {
        record("secrets_and_env", {
          rule: ruleId,
          location: loc,
          detail: `[REDACTED:${ruleId}] Potential secret or sensitive credential exposure`,
        }, supCtx);
      }

      const codeLine = stripped.codeLines[idx] ?? "";
      const commentLine = stripped.commentLines[idx] ?? "";
      const noRegexLine = stripped.noRegexLines[idx] ?? "";

      // STEP B: Gate Bypasses
      for (const p of CODE_GATE_PATTERNS) {
        if (p.re.test(codeLine)) {
          record("gate_bypasses", { rule: p.id, location: loc, detail: `Gate suppression or skipped check (${p.id})` }, supCtx);
        }
      }
      for (const p of COMMENT_GATE_PATTERNS) {
        if (p.re.test(commentLine)) {
          record("gate_bypasses", { rule: p.id, location: loc, detail: `Inline type/lint suppression (${p.id})` }, supCtx);
        }
      }

      // STEP C: GitHub Actions Security
      if (isGha && !testOrCfg) {
        const trimmedGha = rawLine.trim();
        const indent = rawLine.length - rawLine.trimStart().length;
        if (inGhaRun && trimmedGha && indent <= ghaIndent) inGhaRun = false;
        if (/^(?:-\s*)?run\s*:/.test(trimmedGha)) {
          const inlineCmd = trimmedGha.replace(/^(?:-\s*)?run\s*:\s*/, "");
          if (/^[|>]-?$/.test(inlineCmd)) {
            inGhaRun = true;
            ghaIndent = indent;
          } else if (GHA_UNTRUSTED_EXPR_RE.test(inlineCmd)) {
            record("security_sinks", { rule: "gha-script-injection", location: loc, detail: "Untrusted github.event expression interpolated inside workflow run:" }, supCtx);
          }
        } else if (inGhaRun && GHA_UNTRUSTED_EXPR_RE.test(rawLine)) {
          record("security_sinks", { rule: "gha-script-injection", location: loc, detail: "Untrusted github.event expression interpolated inside workflow run script" }, supCtx);
        }
        const usesMatch = GHA_USES_RE.exec(codeLine);
        if (usesMatch && !GHA_SHA40_RE.test(usesMatch[2])) {
          record("security_sinks", { rule: "gha-unpinned-action", location: loc, detail: `Action "${usesMatch[1]}@${usesMatch[2]}" is not pinned to a 40-char commit SHA` }, supCtx);
        }
        if (/\bpull_request_target\b/.test(codeLine)) {
          record("security_sinks", { rule: "gha-pull-request-target", location: loc, detail: "Workflow uses pull_request_target trigger — verify no untrusted PR checkout" }, supCtx);
        }
      }

      // STEP D: Terraform / IaC
      if ((ext === ".tf" || ext === ".tfvars") && !testOrCfg) {
        if (TERRAFORM_INSECURE_RE.test(codeLine)) {
          record("security_sinks", { rule: "terraform-public-or-unencrypted", location: loc, detail: safeSnippet }, supCtx);
        } else if (/0\.0\.0\.0\/0/.test(rawLine)) {
          const ctxWin = rawLines.slice(Math.max(0, idx - 5), Math.min(rawLines.length, idx + 4)).join(" ");
          if (/\b(?:22|3389|ingress)\b/i.test(ctxWin)) {
            record("security_sinks", { rule: "terraform-public-or-unencrypted", location: loc, detail: "Unrestricted 0.0.0.0/0 ingress CIDR detected in Terraform resource" }, supCtx);
          }
        }
      }

      // STEP E: Code & Raw Security Sinks
      if (isCode && !testOrCfg) {
        for (const p of CODE_SECURITY_SINKS) {
          if (p.re.test(codeLine)) {
            record("security_sinks", { rule: p.id, location: loc, detail: `Security-sensitive sink requires sanitization/auth audit (${p.id})` }, supCtx);
          }
        }
        for (const p of RAW_SECURITY_SINKS) {
          if (p.re.test(noRegexLine)) {
            record("security_sinks", { rule: p.id, location: loc, detail: `Security-sensitive sink detected (${p.id})` }, supCtx);
          }
        }
        if (ext === ".go" && /\bhttp\.(?:Get|Post|PostForm|Head)\s*\(/.test(codeLine)) {
          record("architecture_hygiene", { rule: "go-default-http-no-timeout", location: loc, detail: "Default Go http client call lacks request timeout" }, supCtx);
        }
        analyzeNativeCodeLine(ext, codeLine, noRegexLine, loc, supCtx, testOrCfg, record);
      }

      // STEP F: Placeholders & Slop (strictly using redacted snippets)
      if (isCode) {
        if (COMMENT_TODO_RE.test(commentLine)) {
          record("placeholders_and_slop", { rule: "todo-fixme-hack", location: loc, detail: safeSnippet }, supCtx);
        }
        for (const p of CODE_SLOP_PATTERNS) {
          if (p.extOnly && ext !== p.extOnly) continue;
          if (p.isConsoleLogCheck && isCliFile && /\bconsole\.(?:log|debug)\s*\(/.test(codeLine)) continue;
          if (p.re.test(codeLine)) {
            record("placeholders_and_slop", { rule: p.id, location: loc, detail: safeSnippet }, supCtx);
          }
        }
        for (const p of NO_REGEX_SLOP_PATTERNS) {
          if (p.skipTestOrConfig && testOrCfg) continue;
          if (p.re.test(noRegexLine)) {
            record("placeholders_and_slop", { rule: p.id, location: loc, detail: safeSnippet }, supCtx);
          }
        }
      }

      // STEP G: UI / CSS Traps
      if (isUi) {
        if (/prefers-reduced-motion\s*:\s*reduce/i.test(rawLine)) {
          inReducedMotion = true;
          reducedDepth = 0;
        }
        if (inReducedMotion) {
          for (const ch of rawLine) {
            if (ch === "{") reducedDepth += 1;
            else if (ch === "}" && --reducedDepth <= 0) inReducedMotion = false;
          }
        }
        for (const p of UI_TRAP_PATTERNS) {
          if (!p.re.test(noRegexLine)) continue;
          if (p.checkDvhFallback) {
            const nextLine = rawLines.slice(idx + 1, idx + 4).find((l) => l.trim().length > 0) || "";
            if (/\b(?:100dvh|100svh|h-dvh|h-svh|min-h-dvh)\b/.test(`${rawLine} ${nextLine}`)) continue;
          }
          if (p.checkReducedMotion && inReducedMotion) continue;
          record("ui_css_traps", { rule: p.id, location: loc, detail: safeSnippet }, supCtx);
        }
      }
    }
  }

  // Deterministic lexicographical directory walk with symlink cycle guard
  const visitedRealDirs = new Set();

  function walk(dir, activeWalkRules, activeGitRules) {
    let realDir;
    try {
      realDir = fs.realpathSync(dir);
    } catch {
      return;
    }
    const dirKey = normalizePathKey(realDir);
    if (visitedRealDirs.has(dirKey)) return;
    visitedRealDirs.add(dirKey);

    let entries;
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch {
      return;
    }
    entries.sort((a, b) => compareCodepoint(a.name, b.name));

    let dirWalkRules = activeWalkRules;
    let dirGitRules = activeGitRules;
    if (dir !== rootDir && fs.existsSync(path.join(dir, ".gitignore"))) {
      const nested = compileIgnoreRules(
        fs.readFileSync(path.join(dir, ".gitignore"), "utf8"),
        toPosix(path.relative(rootDir, dir))
      );
      dirWalkRules = [...activeWalkRules, ...nested];
      dirGitRules = [...activeGitRules, ...nested];
    }

    for (const entry of entries) {
      const fullPath = path.join(dir, entry.name);
      const relPosix = toPosix(path.relative(rootDir, fullPath));

      if (entry.isDirectory()) {
        if (!DEFAULT_IGNORE_DIRS.has(entry.name) && !isPathIgnored(relPosix, true, dirWalkRules)) {
          if (isUnignoredUploadsDir(fullPath, relPosix, dirGitRules, isPathIgnored)) {
            record("secrets_and_env", { rule: "uploads-dir-not-gitignored", location: relPosix, detail: `Runtime uploads directory "${relPosix}" is not excluded by .gitignore` });
          }
          walk(fullPath, dirWalkRules, dirGitRules);
        }
        continue;
      }
      if (entry.isSymbolicLink()) {
        let st;
        try {
          st = fs.statSync(fullPath);
        } catch {
          continue;
        }
        if (st.isDirectory()) {
          if (!DEFAULT_IGNORE_DIRS.has(entry.name) && !isPathIgnored(relPosix, true, dirWalkRules)) {
            walk(fullPath, dirWalkRules, dirGitRules);
          }
          continue;
        }
        if (!st.isFile()) continue;
      } else if (!entry.isFile()) {
        continue;
      }

      if (isLiveEnvFileName(entry.name)) {
        scanFile(fullPath, relPosix, dirGitRules);
        continue;
      }
      recordTestFile(testInventory, relPosix, manifestWorkspaces);
      if (!isPathIgnored(relPosix, false, dirWalkRules)) {
        scanFile(fullPath, relPosix, dirGitRules);
      }
    }
  }

  if (isSingleFile) scanFile(absTarget, path.basename(absTarget), rootGitignoreRules);
  else walk(rootDir, walkIgnoreRules, rootGitignoreRules);

  for (const bucket of BUCKETS) {
    findings[bucket].sort(
      (a, b) =>
        compareCodepoint(a.location, b.location) ||
        compareCodepoint(a.rule, b.rule) ||
        compareCodepoint(a.fingerprint, b.fingerprint)
    );
  }
  suppressions.sort((a, b) => compareCodepoint(a.location, b.location) || compareCodepoint(a.rule, b.rule));

  let baselineDelta = null;
  if (compareBaselinePath) {
    if (!fs.existsSync(compareBaselinePath)) {
      throw new Error(`Baseline file not found: ${options.compareBaseline}`);
    }
    let prev;
    try {
      prev = JSON.parse(fs.readFileSync(compareBaselinePath, "utf8"));
    } catch (err) {
      throw new Error(`Invalid baseline JSON at ${options.compareBaseline}: ${err.message}`);
    }
    baselineDelta = computeBaselineDelta(prev, findings, counts);
  }

  const stackInfo = stackCollector
    ? stackCollector.finalize()
    : { archetypes: [], detectedStacks: ["Single File"], recommendedPlaybooks: [], workspaces: [] };

  const report = {
    tool: "prodseal",
    version: SCANNER_VERSION,
    scannedAt: new Date().toISOString(),
    target: path.basename(absTarget) || ".",
    detectedStacks: stackInfo.detectedStacks,
    archetypes: stackInfo.archetypes,
    workspaces: stackInfo.workspaces,
    recommendedPlaybooks: stackInfo.recommendedPlaybooks,
    testInventory: finalizeTestInventory(testInventory),
    counts,
    severityCounts,
    suppressions,
    baselineDelta,
    findings,
  };

  if (saveBaselinePath) {
    fs.mkdirSync(path.dirname(saveBaselinePath), { recursive: true });
    fs.writeFileSync(saveBaselinePath, `${JSON.stringify(report, null, 2)}\n`, "utf8");
  }

  return report;
}

function flattenFindings(findingsObj) {
  const all = [];
  if (!findingsObj || typeof findingsObj !== "object") return all;
  for (const bucket of BUCKETS) {
    for (const item of findingsObj[bucket] || []) {
      const fp = item.fingerprint || computeFingerprint(item.rule, item.location, bucket, item.detail);
      all.push({ ...item, bucket, fingerprint: fp });
    }
  }
  return all;
}

function computeBaselineDelta(prevReport, currentFindings, currentCounts) {
  const prevByFp = new Map();
  for (const item of flattenFindings(prevReport.findings)) {
    const entry = prevByFp.get(item.fingerprint) || [];
    entry.push(item);
    prevByFp.set(item.fingerprint, entry);
  }
  const added = [];
  const unchanged = [];
  for (const item of flattenFindings(currentFindings)) {
    const list = prevByFp.get(item.fingerprint);
    if (list && list.length > 0) { list.shift(); unchanged.push(item); }
    else added.push(item);
  }
  const resolved = [];
  for (const list of prevByFp.values()) resolved.push(...list);

  const buckets = {};
  for (const b of BUCKETS) {
    const prevVal = prevReport.counts && typeof prevReport.counts[b] === "number" ? prevReport.counts[b] : 0;
    const currVal = currentCounts[b] || 0;
    const diff = currVal - prevVal;
    buckets[b] = { previous: prevVal, current: currVal, delta: diff > 0 ? `+${diff}` : `${diff}` };
  }
  return { summary: { added: added.length, resolved: resolved.length, unchanged: unchanged.length }, added, resolved, unchangedCount: unchanged.length, buckets };
}

export function evaluateFailOn(report, failOn) {
  if (!failOn || failOn === "none") return { shouldFail: false, reason: null, matchedCount: 0 };
  const norm = String(failOn).toLowerCase();
  const sev = report.severityCounts || {};
  const map = {
    any: [report.counts?.totalFindings || 0, "--fail-on any"],
    p0: [sev.P0 || 0, "P0"],
    p1: [(sev.P0 || 0) + (sev.P1 || 0), "P0/P1"],
    p2: [(sev.P0 || 0) + (sev.P1 || 0) + (sev.P2 || 0), "P0-P2"],
    p3: [report.counts?.totalFindings || 0, "P0-P3"],
  };
  if (map[norm]) {
    const [count, label] = map[norm];
    return { shouldFail: count > 0, reason: count > 0 ? `${count} finding(s) matched ${label}` : null, matchedCount: count };
  }
  if (BUCKETS.includes(norm)) {
    const count = report.counts?.[norm] || 0;
    return { shouldFail: count > 0, reason: count > 0 ? `${count} finding(s) in bucket "${norm}"` : null, matchedCount: count };
  }
  throw new Error(`Invalid --fail-on value "${failOn}". Expected p0, p1, p2, p3, any, none, or a bucket (${BUCKETS.join(", ")}).`);
}

// --- Report Formatters (text | json | markdown | sarif 2.1.0) ---

function sarifLevelFor(severity) {
  return severity === "P0" || severity === "P1" ? "error" : severity === "P2" ? "warning" : "note";
}

function parseLocationUriAndLine(location) {
  const m = /^(.*?):L(\d+)(?:-L(\d+))?$/.exec(String(location || ""));
  if (!m) return { uri: String(location || "."), startLine: 1, endLine: 1 };
  const startLine = Number(m[2]) || 1;
  return { uri: m[1] || ".", startLine, endLine: m[3] ? Number(m[3]) : startLine };
}

function buildSarifReport(report) {
  const usedRuleIds = new Set();
  const results = [];

  for (const bucket of BUCKETS) {
    for (const item of report.findings[bucket] || []) {
      usedRuleIds.add(item.rule);
      const { uri, startLine, endLine } = parseLocationUriAndLine(item.location);
      results.push({
        ruleId: item.rule,
        level: sarifLevelFor(item.severity),
        message: { text: sanitizeOutputDetail(item.detail) || getRuleMeta(item.rule).title },
        locations: [{ physicalLocation: { artifactLocation: { uri }, region: { startLine, endLine } } }],
        partialFingerprints: { primaryLocationLineHash: item.fingerprint },
        properties: { severity: item.severity, bucket: item.bucket, pillar: item.pillar, owasp: item.owasp, cwe: item.cwe, wcag: item.wcag },
      });
    }
  }

  for (const sup of report.suppressions || []) {
    usedRuleIds.add(sup.rule);
    const { uri, startLine, endLine } = parseLocationUriAndLine(sup.location);
    results.push({
      ruleId: sup.rule,
      level: "note",
      message: { text: `Audited inline suppression: ${sanitizeOutputDetail(sup.reason)}` },
      locations: [{ physicalLocation: { artifactLocation: { uri }, region: { startLine, endLine } } }],
      suppressions: [{ kind: "inSource", justification: sanitizeOutputDetail(sup.reason) }],
    });
  }

  const ruleEntries = (usedRuleIds.size > 0 ? Array.from(usedRuleIds).sort(compareCodepoint).map((id) => getRuleMeta(id)) : RULES_CATALOG).map((meta) => {
    const tags = [meta.bucket, meta.severity, meta.pillar, meta.owasp, meta.cwe, meta.wcag].filter(Boolean);
    return {
      id: meta.id, name: meta.id, shortDescription: { text: meta.title },
      fullDescription: { text: meta.remediation }, help: { text: meta.remediation },
      defaultConfiguration: { level: sarifLevelFor(meta.severity) },
      properties: { severity: meta.severity, bucket: meta.bucket, pillar: meta.pillar, owasp: meta.owasp, cwe: meta.cwe, wcag: meta.wcag, tags },
    };
  });

  return {
    $schema: "https://json.schemastore.org/sarif-2.1.0.json",
    version: "2.1.0",
    runs: [{ tool: { driver: { name: "prodseal", version: report.version || SCANNER_VERSION, informationUri: "https://github.com/0xheycat/prodseal", rules: ruleEntries } }, results }],
  };
}

export function formatReport(report, format = "text", options = {}) {
  const noLimit = Boolean(options.noLimit);
  const fmt = String(format || "text").toLowerCase();
  if (fmt === "json") return `${JSON.stringify(report, null, 2)}\n`;
  if (fmt === "sarif") return `${JSON.stringify(buildSarifReport(report), null, 2)}\n`;

  if (fmt === "markdown") {
    const lines = [
      `## ProdSeal Preflight Receipt — \`${report.target}\``,
      "",
      `- **Files scanned:** ${report.counts.totalFilesScanned}`,
      `- **Total findings:** ${report.counts.totalFindings} (P0: ${report.severityCounts.P0}, P1: ${report.severityCounts.P1}, P2: ${report.severityCounts.P2}, P3: ${report.severityCounts.P3})`,
      `- **Detected stacks:** ${report.detectedStacks.join(", ")}`,
      `- **Recommended playbooks:** ${report.recommendedPlaybooks.length ? report.recommendedPlaybooks.join(", ") : "(Core phases only)"}`,
      ...(report.testInventory?.totalTestFiles ? [`- **Test files discovered:** ${report.testInventory.totalTestFiles} (${Object.entries(report.testInventory.byPattern).map(([k, v]) => `${k}: ${v}`).join(", ")})`] : []),
      `- **Audited suppressions:** ${(report.suppressions || []).length}`,
      "",
      "| Bucket | Findings |",
      "| :--- | ---: |",
      ...BUCKETS.map((b) => `| \`${b}\` | ${report.counts[b]} |`),
    ];
    if (report.baselineDelta) {
      const s = report.baselineDelta.summary;
      lines.push("", "### Baseline Delta", `- Added: **${s.added}** · Resolved: **${s.resolved}** · Unchanged: **${s.unchanged}**`);
    }
    for (const b of BUCKETS) {
      const list = report.findings[b] || [];
      if (!list.length) continue;
      const shown = noLimit ? list : list.slice(0, MAX_DISPLAY_PER_BUCKET);
      lines.push("", `### \`${b}\` (${shown.length} of ${list.length})`);
      for (const item of shown) lines.push(`- **[${item.severity}] \`${item.rule}\`** \`${item.location}\` — ${item.detail}`);
      if (!noLimit && list.length > MAX_DISPLAY_PER_BUCKET) lines.push(`- _... +${list.length - MAX_DISPLAY_PER_BUCKET} more (re-run with \`--no-limit\`)_`);
    }
    if ((report.suppressions || []).length > 0) {
      lines.push("", "### Audited Inline Suppressions");
      for (const sup of report.suppressions) lines.push(`- \`${sup.rule}\` at \`${sup.location}\` — ${sup.reason}`);
    }
    return `${lines.join("\n")}\n`;
  }

  const lines = [
    `=== PRODSEAL DETERMINISTIC PREFLIGHT RECEIPT (v${report.version}) ===`,
    `Target: ${report.target}`,
    `Files Scanned: ${report.counts.totalFilesScanned}`,
    `Detected Stacks: ${report.detectedStacks.join(", ")}`,
    `Archetypes: ${report.archetypes.length ? report.archetypes.join(", ") : "(none)"}`,
    `Recommended Playbooks: ${report.recommendedPlaybooks.length ? report.recommendedPlaybooks.join(", ") : "(Core phases only)"}`,
    ...(report.testInventory?.totalTestFiles ? [`Test Files Discovered: ${report.testInventory.totalTestFiles} (${Object.entries(report.testInventory.byPattern).map(([k, v]) => `${k}: ${v}`).join(", ")})`] : []),
    `Severity Summary: P0=${report.severityCounts.P0} P1=${report.severityCounts.P1} P2=${report.severityCounts.P2} P3=${report.severityCounts.P3} (Total=${report.counts.totalFindings})`,
    "",
    "--- Bucket Counts ---",
  ];
  for (const b of BUCKETS) {
    const delta = report.baselineDelta?.buckets?.[b] ? ` (delta: ${report.baselineDelta.buckets[b].delta})` : "";
    lines.push(`  ${b}: ${report.counts[b]}${delta}`);
  }
  if (report.baselineDelta) {
    const s = report.baselineDelta.summary;
    lines.push("", "--- Baseline Delta ---", `  added=${s.added} resolved=${s.resolved} unchanged=${s.unchanged}`);
  }
  for (const b of BUCKETS) {
    const list = report.findings[b] || [];
    if (!list.length) continue;
    const shown = noLimit ? list : list.slice(0, MAX_DISPLAY_PER_BUCKET);
    lines.push("", `--- [${b}] (${shown.length} of ${list.length} shown) ---`);
    for (const item of shown) lines.push(`  • [${item.severity}][${item.rule}] ${item.location} — ${item.detail}`);
    if (!noLimit && list.length > MAX_DISPLAY_PER_BUCKET) lines.push(`  ... +${list.length - MAX_DISPLAY_PER_BUCKET} more (re-run with --no-limit or --format json)`);
  }
  if ((report.suppressions || []).length > 0) {
    lines.push("", `--- Audited Inline Suppressions (${report.suppressions.length}) ---`);
    for (const sup of report.suppressions) lines.push(`  • [${sup.rule}] ${sup.location} — ${sup.reason}`);
  }
  return `${lines.join("\n")}\n`;
}

// --- CLI Entrypoint ---

function printScanHelp() {
  process.stdout.write(
    [
      `prodseal scan (preflight-scan v${SCANNER_VERSION})`,
      "",
      "Usage:",
      "  prodseal scan [targetDir] [options]",
      "  node skills/prodseal/scripts/preflight-scan.mjs [targetDir] [options]",
      "",
      "Options:",
      "  --format <text|json|markdown|sarif>     Output format (default: text)",
      "  --json                                  Shorthand for --format json",
      "  --sarif-out <path>                      Write SARIF 2.1.0 report to file",
      "  --markdown-out <path>                   Write Markdown report to file",
      "  --json-out <path>                       Write JSON report to file",
      "  --fail-on <p0|p1|p2|p3|any|none|bucket> Exit 1 if matching findings exist",
      "  --ignore <glob>                         Additional ignore glob (repeatable)",
      "  --no-limit                              Show all findings in text/markdown output",
      "  --save-baseline <path>                  Write baseline JSON receipt",
      "  --compare-baseline <path>               Compare against a saved baseline by fingerprint",
      "  -h, --help                              Show this help",
      "  -v, --version                           Show version",
      "",
    ].join("\n")
  );
}

function readFlagValue(argv, index, flagName) {
  const val = argv[index + 1];
  if (!val || val.startsWith("-")) throw new Error(`Missing value for ${flagName}`);
  return val;
}

function parseScanArgs(argv) {
  const opts = {
    targetDir: process.cwd(), positionalSet: false, format: "text", failOn: "none",
    ignore: [], noLimit: false, saveBaseline: null, compareBaseline: null,
    sarifOut: null, markdownOut: null, jsonOut: null, help: false, version: false,
  };
  const validFormats = new Set(["text", "json", "markdown", "sarif"]);
  const valueFlags = new Map([
    ["--fail-on", (v) => { opts.failOn = v; }],
    ["--ignore", (v) => { opts.ignore.push(v); }],
    ["--save-baseline", (v) => { opts.saveBaseline = v; }],
    ["--compare-baseline", (v) => { opts.compareBaseline = v; }],
    ["--sarif-out", (v) => { opts.sarifOut = v; }],
    ["--markdown-out", (v) => { opts.markdownOut = v; }],
    ["--json-out", (v) => { opts.jsonOut = v; }],
  ]);

  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (a === "-h" || a === "--help") opts.help = true;
    else if (a === "-v" || a === "--version") opts.version = true;
    else if (a === "--json") opts.format = "json";
    else if (a === "--no-limit") opts.noLimit = true;
    else if (a === "--format" || a.startsWith("--format=")) {
      const v = (a === "--format" ? readFlagValue(argv, i++, "--format") : a.slice("--format=".length)).toLowerCase();
      if (!validFormats.has(v)) throw new Error(`Invalid --format "${v}". Expected text, json, markdown, or sarif.`);
      opts.format = v;
    } else if (a.startsWith("--")) {
      const eq = a.indexOf("=");
      const flag = eq === -1 ? a : a.slice(0, eq);
      const setter = valueFlags.get(flag);
      if (!setter) throw new Error(`Unknown flag "${a}". Run with --help to see supported options.`);
      const val = eq === -1 ? readFlagValue(argv, i++, flag) : a.slice(eq + 1);
      if (!val) throw new Error(`Missing value for ${flag}`);
      setter(val);
    } else if (a.startsWith("-")) {
      throw new Error(`Unknown flag "${a}". Run with --help to see supported options.`);
    } else if (!opts.positionalSet) {
      opts.targetDir = a;
      opts.positionalSet = true;
    } else {
      throw new Error(`Unexpected positional argument "${a}".`);
    }
  }
  return opts;
}

export async function runScanCli(argv = process.argv.slice(2)) {
  let opts;
  try {
    opts = parseScanArgs(argv);
  } catch (err) {
    process.stderr.write(`Error: ${err.message}\n`);
    return 2;
  }
  if (opts.help) { printScanHelp(); return 0; }
  if (opts.version) { process.stdout.write(`prodseal v${SCANNER_VERSION}\n`); return 0; }

  let report;
  let failEval;
  const formattedCache = new Map();
  const render = (fmt) => {
    if (!formattedCache.has(fmt)) formattedCache.set(fmt, formatReport(report, fmt, { noLimit: opts.noLimit }));
    return formattedCache.get(fmt);
  };
  try {
    report = scanRepo(opts.targetDir, {
      ignore: opts.ignore,
      saveBaseline: opts.saveBaseline,
      compareBaseline: opts.compareBaseline,
      sarifOut: opts.sarifOut,
      markdownOut: opts.markdownOut,
      jsonOut: opts.jsonOut,
    });
    failEval = evaluateFailOn(report, opts.failOn);
    for (const [outPath, fmt] of [[opts.sarifOut, "sarif"], [opts.markdownOut, "markdown"], [opts.jsonOut, "json"]]) {
      if (!outPath) continue;
      const resolvedOut = path.resolve(outPath);
      fs.mkdirSync(path.dirname(resolvedOut), { recursive: true });
      fs.writeFileSync(resolvedOut, render(fmt), "utf8");
    }
  } catch (err) {
    process.stderr.write(`Error: ${err.message}\n`);
    return 2;
  }

  process.stdout.write(render(opts.format));
  return failEval.shouldFail ? 1 : 0;
}

const isDirectExecution = process.argv[1] && samePath(process.argv[1], fileURLToPath(import.meta.url));
if (isDirectExecution) {
  runScanCli(process.argv.slice(2))
    .then((code) => { if (typeof code === "number" && code !== 0) process.exitCode = code; })
    .catch((err) => { process.stderr.write(`Fatal error: ${err && err.message ? err.message : String(err)}\n`); process.exitCode = 2; });
}
