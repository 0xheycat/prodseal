import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const PACKAGE_ROOT = path.resolve(__dirname, "..");
export const CANONICAL_SKILL_DIR = path.join(PACKAGE_ROOT, "skills", "prodseal");
export const DIST_ADAPTERS_DIR = path.join(PACKAGE_ROOT, "dist", "adapters");

export const MARKER_START = "<!-- prodseal:start -->";
export const MARKER_END = "<!-- prodseal:end -->";
const YAML_MARKER_START = "# prodseal:start";
const YAML_MARKER_END = "# prodseal:end";
const RULE_MAX_BYTES = 24000;

export const TARGET_ALIASES = {
  "claude-code": "claude",
  "github-copilot": "copilot",
  "gemini-cli": "gemini",
  "roo-code": "roo",
};

export const TARGETS = {
  antigravity: {
    id: "antigravity",
    label: "Google Antigravity",
    workspaceMarkers: [".agents"],
    globalMarkers: [path.join(".gemini", "config")],
    workspaceSkillDir: path.join(".agents", "skills", "prodseal"),
    globalSkillDir: path.join(".gemini", "config", "skills", "prodseal"),
    ruleAdapter: null,
    instructionFile: "AGENTS.md",
  },
  claude: {
    id: "claude",
    label: "Claude Code",
    workspaceMarkers: [".claude", "CLAUDE.md"],
    globalMarkers: [".claude"],
    workspaceSkillDir: path.join(".claude", "skills", "prodseal"),
    globalSkillDir: path.join(".claude", "skills", "prodseal"),
    ruleAdapter: null,
    instructionFile: "CLAUDE.md",
  },
  codex: {
    id: "codex",
    label: "OpenAI Codex CLI",
    workspaceMarkers: [".codex", "AGENTS.md"],
    globalMarkers: [".codex"],
    workspaceSkillDir: path.join(".codex", "skills", "prodseal"),
    globalSkillDir: path.join(".codex", "skills", "prodseal"),
    ruleAdapter: null,
    instructionFile: "AGENTS.md",
  },
  cursor: {
    id: "cursor",
    label: "Cursor",
    workspaceMarkers: [".cursor", ".cursorrules"],
    globalMarkers: [".cursor"],
    workspaceSkillDir: path.join(".cursor", "skills", "prodseal"),
    globalSkillDir: path.join(".cursor", "skills", "prodseal"),
    ruleAdapter: { sourceRel: path.join("cursor", "prodseal.mdc"), destRel: path.join(".cursor", "rules", "prodseal.mdc") },
    instructionFile: "AGENTS.md",
  },
  copilot: {
    id: "copilot",
    label: "GitHub Copilot",
    workspaceMarkers: [".github"],
    globalMarkers: [".copilot"],
    workspaceSkillDir: path.join(".github", "skills", "prodseal"),
    globalSkillDir: path.join(".copilot", "skills", "prodseal"),
    ruleAdapter: { sourceRel: path.join("copilot", "prodseal.prompt.md"), destRel: path.join(".github", "prompts", "prodseal.prompt.md") },
    instructionFile: path.join(".github", "copilot-instructions.md"),
  },
  gemini: {
    id: "gemini",
    label: "Gemini CLI",
    workspaceMarkers: [".gemini", "GEMINI.md"],
    globalMarkers: [".gemini"],
    workspaceSkillDir: path.join(".gemini", "skills", "prodseal"),
    globalSkillDir: path.join(".gemini", "skills", "prodseal"),
    ruleAdapter: null,
    instructionFile: "GEMINI.md",
  },
  windsurf: {
    id: "windsurf",
    label: "Windsurf (Cascade)",
    workspaceMarkers: [".windsurf", ".windsurfrules"],
    globalMarkers: [path.join(".codeium", "windsurf")],
    workspaceSkillDir: path.join(".windsurf", "skills", "prodseal"),
    globalSkillDir: path.join(".codeium", "windsurf", "skills", "prodseal"),
    ruleAdapter: { sourceRel: path.join("windsurf", "prodseal.md"), destRel: path.join(".windsurf", "rules", "prodseal.md") },
    instructionFile: null,
  },
  cline: {
    id: "cline",
    label: "Cline",
    workspaceMarkers: [".cline", ".clinerules"],
    globalMarkers: [".cline"],
    workspaceSkillDir: path.join(".cline", "skills", "prodseal"),
    globalSkillDir: path.join(".cline", "skills", "prodseal"),
    ruleAdapter: { sourceRel: path.join("cline", "prodseal.md"), destRel: path.join(".clinerules", "prodseal.md"), guardLegacyFile: ".clinerules" },
    instructionFile: null,
  },
  roo: {
    id: "roo",
    label: "Roo Code",
    workspaceMarkers: [".roo", ".roorules"],
    globalMarkers: [".roo"],
    workspaceSkillDir: path.join(".roo", "skills", "prodseal"),
    globalSkillDir: path.join(".roo", "skills", "prodseal"),
    ruleAdapter: { sourceRel: path.join("roo", "prodseal.md"), destRel: path.join(".roo", "rules", "prodseal.md") },
    instructionFile: null,
  },
  opencode: {
    id: "opencode",
    label: "OpenCode",
    workspaceMarkers: [".opencode"],
    globalMarkers: [path.join(".config", "opencode")],
    workspaceSkillDir: path.join(".opencode", "skills", "prodseal"),
    globalSkillDir: path.join(".config", "opencode", "skills", "prodseal"),
    ruleAdapter: null,
    instructionFile: "AGENTS.md",
  },
  continue: {
    id: "continue",
    label: "Continue",
    workspaceMarkers: [".continue"],
    globalMarkers: [".continue"],
    workspaceSkillDir: path.join(".agents", "skills", "prodseal"),
    globalSkillDir: path.join(".continue", "skills", "prodseal"),
    ruleAdapter: { sourceRel: path.join("continue", "prodseal.md"), destRel: path.join(".continue", "rules", "prodseal.md") },
    instructionFile: null,
  },
  aider: {
    id: "aider",
    label: "Aider",
    workspaceMarkers: [".aider.conf.yml"],
    globalMarkers: [".aider.conf.yml"],
    workspaceSkillDir: path.join(".agents", "skills", "prodseal"),
    globalSkillDir: path.join(".agents", "skills", "prodseal"),
    ruleAdapter: null,
    instructionFile: ".aider.conf.yml",
    isAiderConfig: true,
  },
};

export const ALL_TARGET_IDS = Object.keys(TARGETS);

function toPosix(filePath) {
  return filePath.split(path.sep).join("/");
}

function normalizeTextLf(text) {
  return String(text).replace(/\r\n/g, "\n").replace(/\r/g, "\n");
}

function listRelativeFiles(dirPath) {
  const files = [];
  function walk(curr, prefix) {
    const entries = fs.readdirSync(curr, { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
    for (const entry of entries) {
      const rel = prefix ? `${prefix}/${entry.name}` : entry.name;
      const full = path.join(curr, entry.name);
      if (entry.isDirectory()) walk(full, rel);
      else if (entry.isFile()) files.push(rel);
    }
  }
  walk(dirPath, "");
  return files;
}

function filesMatchNormalized(fileA, fileB) {
  const bufA = fs.readFileSync(fileA);
  const bufB = fs.readFileSync(fileB);
  if (bufA.includes(0) || bufB.includes(0)) return bufA.equals(bufB);
  return normalizeTextLf(bufA.toString("utf8")) === normalizeTextLf(bufB.toString("utf8"));
}

function safeStatWith(statFn, targetPath) {
  try {
    return statFn(targetPath);
  } catch (err) {
    if (err && (err.code === "ENOENT" || err.code === "ENOTDIR")) return null;
    throw err;
  }
}

const safeLstat = (targetPath) => safeStatWith(fs.lstatSync, targetPath);
const safeStat = (targetPath) => safeStatWith(fs.statSync, targetPath);

export function normalizeTargetName(raw) {
  const lower = String(raw || "").trim().toLowerCase();
  return TARGET_ALIASES[lower] || lower;
}

export function resolveTargets(requestedTargets, options = {}) {
  const cwd = path.resolve(options.cwd || process.cwd());
  const homeDir = path.resolve(options.homeDir || os.homedir());
  const isGlobal = Boolean(options.global);

  if (requestedTargets && requestedTargets.length > 0) {
    const out = [];
    const seen = new Set();
    const pushUnique = (id) => {
      if (!seen.has(id)) {
        seen.add(id);
        out.push(id);
      }
    };
    for (const raw of requestedTargets) {
      for (const part of String(raw).split(",").map((s) => s.trim()).filter(Boolean)) {
        const norm = normalizeTargetName(part);
        if (norm === "all") ALL_TARGET_IDS.forEach(pushUnique);
        else if (!TARGETS[norm]) {
          throw new Error(`Unknown target "${part}". Valid targets: all, ${ALL_TARGET_IDS.join(", ")}`);
        } else pushUnique(norm);
      }
    }
    if (out.length === 0) {
      throw new Error(`Missing value for --target. Valid targets: all, ${ALL_TARGET_IDS.join(", ")}`);
    }
    return { targets: out, autoDetected: false };
  }

  const detected = detectTargets(cwd, { global: isGlobal, homeDir });
  return { targets: detected.length > 0 ? detected : ["antigravity"], autoDetected: true };
}

export function detectTargets(cwd, options = {}) {
  const rootDir = options.global
    ? path.resolve(options.homeDir || os.homedir())
    : path.resolve(cwd || process.cwd());
  const found = [];

  for (const id of ALL_TARGET_IDS) {
    const spec = TARGETS[id];
    const markers = options.global ? spec.globalMarkers : spec.workspaceMarkers;
    const hit = markers.some((rel) => safeLstat(path.join(rootDir, rel)) !== null);
    if (hit) {
      found.push(id);
    }
  }
  return found;
}

function copyDirRecursive(srcDir, destDir) {
  fs.mkdirSync(destDir, { recursive: true });
  const entries = fs.readdirSync(srcDir, { withFileTypes: true }).sort((a, b) =>
    a.name < b.name ? -1 : a.name > b.name ? 1 : 0
  );
  for (const entry of entries) {
    const srcPath = path.join(srcDir, entry.name);
    const destPath = path.join(destDir, entry.name);
    if (entry.isDirectory()) {
      copyDirRecursive(srcPath, destPath);
    } else if (entry.isFile()) {
      fs.copyFileSync(srcPath, destPath);
    }
  }
}

function installSkillDirectory(srcDir, destDir, options) {
  const existing = safeLstat(destDir);
  if (options.dryRun) {
    return {
      action: existing ? "update-skill" : "install-skill",
      path: destDir,
      mode: options.symlink ? "symlink" : "copy",
      dryRun: true,
    };
  }

  fs.mkdirSync(path.dirname(destDir), { recursive: true });

  if (existing) {
    if (existing.isSymbolicLink()) {
      fs.unlinkSync(destDir);
    } else {
      fs.rmSync(destDir, { recursive: true, force: true });
    }
  }

  if (options.symlink) {
    const linkType = process.platform === "win32" ? "junction" : "dir";
    try {
      fs.symlinkSync(srcDir, destDir, linkType);
      return {
        action: existing ? "update-skill" : "install-skill",
        path: destDir,
        mode: "symlink",
        dryRun: false,
      };
    } catch (err) {
      if (err && (err.code === "EPERM" || err.code === "EACCES")) {
        copyDirRecursive(srcDir, destDir);
        return {
          action: existing ? "update-skill" : "install-skill",
          path: destDir,
          mode: "copy-fallback",
          warning: `Symlink permission denied (${err.code}); copied files instead.`,
          dryRun: false,
        };
      }
      throw err;
    }
  }

  copyDirRecursive(srcDir, destDir);
  return {
    action: existing ? "update-skill" : "install-skill",
    path: destDir,
    mode: "copy",
    dryRun: false,
  };
}

function readAdapterContent(sourceRel, skillDirRel, rulesOnly) {
  const fullSource = path.join(DIST_ADAPTERS_DIR, sourceRel);
  if (!fs.existsSync(fullSource)) {
    throw new Error(
      `Compiled adapter not found at ${sourceRel}. Run "node scripts/build-adapters.mjs" first.`
    );
  }
  let content = fs.readFileSync(fullSource, "utf8").replace(/\r\n/g, "\n");
  if (!rulesOnly && skillDirRel) {
    const posixSkill = toPosix(skillDirRel);
    content = content.replaceAll(
      'npx --yes prodseal scan "."',
      `node "./${posixSkill}/scripts/preflight-scan.mjs" "."`
    );
  }
  return content;
}

function readMarkerBlockContent() {
  const markerPath = path.join(DIST_ADAPTERS_DIR, "marker-block.md");
  if (fs.existsSync(markerPath)) {
    return fs.readFileSync(markerPath, "utf8").replace(/\r\n/g, "\n").trim();
  }
  return [
    MARKER_START,
    "## ProdSeal Production-Readiness Audit",
    "",
    "- Canonical skill: `.agents/skills/prodseal/SKILL.md`",
    "- Deterministic preflight scan: `npx --yes prodseal scan .`",
    "- Release scoring: `npx --yes prodseal score`",
    "- Live DOM audit: `npx --yes prodseal dom-audit <url>`",
    MARKER_END,
  ].join("\n");
}

export function upsertMarkerBlock(existingContent, blockContent, startTag = MARKER_START, endTag = MARKER_END) {
  const normalized = String(existingContent || "").replace(/\r\n/g, "\n");
  const normalizedBlock = String(blockContent || "").replace(/\r\n/g, "\n").trim();
  const startIdx = normalized.indexOf(startTag);
  const endIdx = startIdx >= 0 ? normalized.indexOf(endTag, startIdx + startTag.length) : -1;

  if (startIdx >= 0 && endIdx >= 0) {
    const before = normalized.slice(0, startIdx);
    const after = normalized.slice(endIdx + endTag.length);
    return `${before}${normalizedBlock}${after}`;
  }

  if (normalized.trim().length === 0) {
    return `${normalizedBlock}\n`;
  }
  const trimmedEnd = normalized.replace(/\s+$/, "");
  return `${trimmedEnd}\n\n${normalizedBlock}\n`;
}

export function removeMarkerBlock(existingContent, startTag = MARKER_START, endTag = MARKER_END) {
  const normalized = String(existingContent || "").replace(/\r\n/g, "\n");
  const startIdx = normalized.indexOf(startTag);
  const endIdx = startIdx >= 0 ? normalized.indexOf(endTag, startIdx + startTag.length) : -1;
  if (startIdx < 0 || endIdx < 0) {
    return { changed: false, content: normalized, isEmpty: normalized.trim().length === 0 };
  }

  const before = normalized.slice(0, startIdx).replace(/\n+$/, "");
  const after = normalized.slice(endIdx + endTag.length).replace(/^\n+/, "");
  let combined = "";
  if (before && after) {
    combined = `${before}\n\n${after}`;
  } else if (before) {
    combined = `${before}\n`;
  } else if (after) {
    combined = after.endsWith("\n") ? after : `${after}\n`;
  }

  return {
    changed: true,
    content: combined,
    isEmpty: combined.trim().length === 0,
  };
}

function updateInstructionFile(filePath, isAiderConfig, skillRelPosix, dryRun) {
  const exists = safeLstat(filePath) !== null;
  const current = exists ? fs.readFileSync(filePath, "utf8") : "";

  if (isAiderConfig) {
    const hasMarker = current.includes(YAML_MARKER_START) && current.includes(YAML_MARKER_END);
    if (exists && !hasMarker && /^\s*read\s*:/m.test(current)) {
      return {
        action: "skip-instruction",
        path: filePath,
        warning: `Existing .aider.conf.yml already defines "read:". Run: aider --read ${skillRelPosix}/SKILL.md`,
        dryRun,
      };
    }
    const block = [
      YAML_MARKER_START,
      "read:",
      `  - ${skillRelPosix}/SKILL.md`,
      YAML_MARKER_END,
    ].join("\n");
    const next = upsertMarkerBlock(current, block, YAML_MARKER_START, YAML_MARKER_END);
    if (!dryRun) {
      fs.mkdirSync(path.dirname(filePath), { recursive: true });
      fs.writeFileSync(filePath, next, "utf8");
    }
    return {
      action: exists ? "update-instruction" : "create-instruction",
      path: filePath,
      dryRun,
    };
  }

  const block = readMarkerBlockContent();
  const next = upsertMarkerBlock(current, block, MARKER_START, MARKER_END);
  if (!dryRun) {
    fs.mkdirSync(path.dirname(filePath), { recursive: true });
    fs.writeFileSync(filePath, next, "utf8");
  }
  return {
    action: exists ? "update-instruction" : "create-instruction",
    path: filePath,
    dryRun,
  };
}

function applyRuleAdapter(targetId, spec, cwd, rulesOnly, dryRun, actions, warnings) {
  const adapterDest = path.join(cwd, spec.ruleAdapter.destRel);
  if (spec.ruleAdapter.guardLegacyFile) {
    const guardStat = safeLstat(path.join(cwd, spec.ruleAdapter.guardLegacyFile));
    if (guardStat && !guardStat.isDirectory()) {
      const msg = `Skipped ${spec.ruleAdapter.destRel} because ${spec.ruleAdapter.guardLegacyFile} is an existing regular file (preserved non-destructively).`;
      warnings.push(msg);
      actions.push({ target: targetId, action: "skip-rule", path: adapterDest, warning: msg, dryRun });
      return;
    }
  }
  const content = readAdapterContent(spec.ruleAdapter.sourceRel, spec.workspaceSkillDir, rulesOnly);
  const exists = safeLstat(adapterDest) !== null;
  if (!dryRun) {
    fs.mkdirSync(path.dirname(adapterDest), { recursive: true });
    fs.writeFileSync(adapterDest, content, "utf8");
  }
  actions.push({
    target: targetId,
    action: exists ? "update-rule" : "install-rule",
    path: adapterDest,
    bytes: Buffer.byteLength(content, "utf8"),
    dryRun,
  });
}

export function installProdseal(options = {}) {
  const cwd = path.resolve(options.cwd || process.cwd());
  const homeDir = path.resolve(options.homeDir || os.homedir());
  const isGlobal = Boolean(options.global);
  const rulesOnly = Boolean(options.rulesOnly);
  const withInstructions = Boolean(options.withInstructions);
  const symlink = Boolean(options.symlink);
  const dryRun = Boolean(options.dryRun);

  if (!rulesOnly && !fs.existsSync(path.join(CANONICAL_SKILL_DIR, "SKILL.md"))) {
    throw new Error(`Canonical skill missing at ${CANONICAL_SKILL_DIR}`);
  }

  const { targets, autoDetected } = resolveTargets(options.targets, {
    cwd,
    homeDir,
    global: isGlobal,
  });

  const actions = [];
  const warnings = [];
  const installedSkillDirs = new Set();
  const updatedInstructionFiles = new Set();

  for (const targetId of targets) {
    const spec = TARGETS[targetId];
    const baseDir = isGlobal ? homeDir : cwd;
    const skillRel = isGlobal ? spec.globalSkillDir : spec.workspaceSkillDir;
    const skillDest = path.join(baseDir, skillRel);

    if (!rulesOnly && !installedSkillDirs.has(skillDest)) {
      installedSkillDirs.add(skillDest);
      const res = installSkillDirectory(CANONICAL_SKILL_DIR, skillDest, { symlink, dryRun });
      actions.push({ target: targetId, ...res });
      if (res.warning) {
        warnings.push(res.warning);
      }
    }

    if (!isGlobal && spec.ruleAdapter) {
      applyRuleAdapter(targetId, spec, cwd, rulesOnly, dryRun, actions, warnings);
    }

    if (!isGlobal && withInstructions && spec.instructionFile) {
      const instrPath = path.join(cwd, spec.instructionFile);
      if (!updatedInstructionFiles.has(instrPath)) {
        updatedInstructionFiles.add(instrPath);
        const res = updateInstructionFile(
          instrPath,
          Boolean(spec.isAiderConfig),
          toPosix(spec.workspaceSkillDir),
          dryRun
        );
        actions.push({ target: targetId, ...res });
        if (res.warning) {
          warnings.push(res.warning);
        }
      }
    }
  }

  return {
    ok: true,
    mode: isGlobal ? "global" : "workspace",
    cwd,
    homeDir,
    autoDetected,
    targets,
    rulesOnly,
    withInstructions,
    symlink,
    dryRun,
    actions,
    warnings,
  };
}

function hasAiderProdsealMarker(cwd) {
  const aiderPath = path.join(cwd, ".aider.conf.yml");
  const st = safeLstat(aiderPath);
  if (!st || !st.isFile()) return false;
  const content = fs.readFileSync(aiderPath, "utf8");
  return content.includes(YAML_MARKER_START) || content.includes(YAML_MARKER_END);
}

export function doctorProdseal(options = {}) {
  const cwd = path.resolve(options.cwd || process.cwd());
  const homeDir = path.resolve(options.homeDir || os.homedir());
  const isGlobal = Boolean(options.global);
  const checkDrift = Boolean(options.checkDrift);
  const baseDir = isGlobal ? homeDir : cwd;
  const canonicalFiles = checkDrift && fs.existsSync(CANONICAL_SKILL_DIR) ? listRelativeFiles(CANONICAL_SKILL_DIR) : [];
  const canonicalSet = checkDrift ? new Set(canonicalFiles) : null;
  const updateCmd = isGlobal ? "npx prodseal update --global" : "npx prodseal update";

  const hasTargetFilter = Array.isArray(options.targets) && options.targets.length > 0;
  const targetIds = hasTargetFilter
    ? resolveTargets(options.targets, { cwd, homeDir, global: isGlobal }).targets
    : ALL_TARGET_IDS;

  const explicitNamedTargets = new Set();
  if (hasTargetFilter) {
    for (const raw of options.targets) {
      for (const part of String(raw).split(",").map((s) => s.trim()).filter(Boolean)) {
        const norm = normalizeTargetName(part);
        if (norm !== "all" && TARGETS[norm]) explicitNamedTargets.add(norm);
      }
    }
  }

  const sharedWorkspaceSkillRel = path.join(".agents", "skills", "prodseal");
  const aiderHasMarker = !isGlobal ? hasAiderProdsealMarker(cwd) : false;
  const continueHasWorkspaceDir = !isGlobal ? safeLstat(path.join(cwd, ".continue")) !== null : false;

  const presentTargets = new Set();
  const coveredInstructions = new Set();
  const checks = [];
  const issues = [];
  const checkedSkillDirs = new Set();
  const checkedInstructions = new Set();

  // Pass 1: Detect targets with installed skill directories or rule adapters first.
  for (const targetId of targetIds) {
    const spec = TARGETS[targetId];
    const skillRel = isGlobal ? spec.globalSkillDir : spec.workspaceSkillDir;
    const skillPath = path.join(baseDir, skillRel);
    const skillLstat = safeLstat(skillPath);
    const rulePath = !isGlobal && spec.ruleAdapter ? path.join(cwd, spec.ruleAdapter.destRel) : null;
    const ruleStat = rulePath ? safeLstat(rulePath) : null;
    const hasRuleFile = Boolean(ruleStat && ruleStat.isFile());

    let skillOwnedByTarget = skillLstat !== null;
    if (!isGlobal && skillOwnedByTarget && skillRel === sharedWorkspaceSkillRel) {
      if (targetId === "continue") {
        skillOwnedByTarget = hasRuleFile || (explicitNamedTargets.has("continue") && continueHasWorkspaceDir);
      } else if (targetId === "aider") {
        skillOwnedByTarget = aiderHasMarker || explicitNamedTargets.has("aider");
      }
    }

    let targetPresent = false;
    if (skillOwnedByTarget) {
      targetPresent = true;
      if (!checkedSkillDirs.has(skillPath)) {
        checkedSkillDirs.add(skillPath);
        const targetStat = safeStat(skillPath);
        if (!targetStat || !targetStat.isDirectory()) {
          issues.push({ target: targetId, path: skillPath, message: "Broken symlink or non-directory skill path." });
        } else {
          const skillMd = path.join(skillPath, "SKILL.md");
          const requiredFiles = [
            "SKILL.md",
            path.join("scripts", "preflight-scan.mjs"),
            path.join("scripts", "score-audit.mjs"),
            path.join("scripts", "dom-audit-probe.js"),
          ];
          const missing = requiredFiles.filter((rel) => !fs.existsSync(path.join(skillPath, rel)));
          if (missing.length > 0) {
            issues.push({ target: targetId, path: skillPath, message: `Missing required skill files: ${missing.join(", ")}` });
          } else if (!/^name:\s*prodseal\s*$/m.test(fs.readFileSync(skillMd, "utf8"))) {
            issues.push({ target: targetId, path: skillMd, message: 'SKILL.md missing frontmatter "name: prodseal".' });
          } else {
            checks.push({ target: targetId, kind: "skill", path: skillPath, mode: skillLstat.isSymbolicLink() ? "symlink" : "copy", ok: true });
            if (checkDrift) {
              let pointsToCanonical = false;
              if (skillLstat.isSymbolicLink()) {
                try {
                  pointsToCanonical = fs.realpathSync(skillPath) === fs.realpathSync(CANONICAL_SKILL_DIR);
                } catch {
                  pointsToCanonical = false;
                }
              }
              if (pointsToCanonical) {
                checks.push({ target: targetId, kind: "skill-drift", path: skillPath, ok: true });
              } else {
                const drifted = [];
                for (const rel of canonicalFiles) {
                  const instFile = path.join(skillPath, rel);
                  const canonFile = path.join(CANONICAL_SKILL_DIR, rel);
                  if (!fs.existsSync(instFile) || !filesMatchNormalized(instFile, canonFile)) drifted.push(rel);
                }
                for (const rel of listRelativeFiles(skillPath)) {
                  if (!canonicalSet.has(rel)) drifted.push(`${rel} (extra)`);
                }
                if (drifted.length > 0) {
                  issues.push({
                    target: targetId,
                    path: skillPath,
                    message: `Installed skill files drifted (${drifted.slice(0, 3).join(", ")}${drifted.length > 3 ? ", ..." : ""}). Run "${updateCmd}" to sync installed adapters.`,
                  });
                } else {
                  checks.push({ target: targetId, kind: "skill-drift", path: skillPath, ok: true });
                }
              }
            }
          }
        }
      }
    }

    if (hasRuleFile) {
      targetPresent = true;
      const bytes = fs.statSync(rulePath).size;
      if (bytes > RULE_MAX_BYTES) {
        issues.push({ target: targetId, path: rulePath, message: `Rule adapter exceeds ${RULE_MAX_BYTES} bytes (${bytes} bytes).` });
      } else {
        checks.push({ target: targetId, kind: "rule", path: rulePath, bytes, ok: true });
        if (checkDrift) {
          const hasSkillDir = Boolean(safeStat(skillPath)?.isDirectory());
          const actualRule = normalizeTextLf(fs.readFileSync(rulePath, "utf8"));
          const expectedRule = normalizeTextLf(readAdapterContent(spec.ruleAdapter.sourceRel, spec.workspaceSkillDir, !hasSkillDir));
          const expectedRulesOnly =
            hasSkillDir && targetId === "continue"
              ? normalizeTextLf(readAdapterContent(spec.ruleAdapter.sourceRel, spec.workspaceSkillDir, true))
              : null;
          const ruleMatches = actualRule === expectedRule || (expectedRulesOnly !== null && actualRule === expectedRulesOnly);
          if (!ruleMatches) {
            issues.push({ target: targetId, path: rulePath, message: `Rule adapter drifted from compiled template. Run "${updateCmd}" to sync installed adapters.` });
          } else {
            checks.push({ target: targetId, kind: "rule-drift", path: rulePath, ok: true });
          }
        }
      }
    }

    if (targetPresent) {
      presentTargets.add(targetId);
      if (!isGlobal && spec.instructionFile) coveredInstructions.add(path.join(cwd, spec.instructionFile));
    }
  }

  // Pass 2: Validate instruction marker blocks; only use them to infer target presence
  // when no primary (skill/rule-installed) target already claims that instruction file.
  if (!isGlobal) {
    const orderedForInstructions = [
      ...targetIds.filter((id) => presentTargets.has(id)),
      ...targetIds.filter((id) => !presentTargets.has(id)),
    ];
    for (const targetId of orderedForInstructions) {
      const spec = TARGETS[targetId];
      if (!spec.instructionFile) continue;
      const instrPath = path.join(cwd, spec.instructionFile);
      if (checkedInstructions.has(instrPath)) continue;
      const instrStat = safeLstat(instrPath);
      if (!instrStat || !instrStat.isFile()) continue;

      const text = fs.readFileSync(instrPath, "utf8");
      const startTag = spec.isAiderConfig ? YAML_MARKER_START : MARKER_START;
      const endTag = spec.isAiderConfig ? YAML_MARKER_END : MARKER_END;
      const startCount = text.split(startTag).length - 1;
      const endCount = text.split(endTag).length - 1;
      if (startCount === 0 && endCount === 0) continue;

      checkedInstructions.add(instrPath);
      if (!coveredInstructions.has(instrPath)) presentTargets.add(targetId);
      if (startCount !== 1 || endCount !== 1) {
        issues.push({ target: targetId, path: instrPath, message: `Malformed prodseal marker block (start=${startCount}, end=${endCount}).` });
      } else {
        checks.push({ target: targetId, kind: "instruction-block", path: instrPath, ok: true });
        if (checkDrift) {
          const normText = normalizeTextLf(text);
          const sIdx = normText.indexOf(startTag);
          const eIdx = normText.indexOf(endTag, sIdx + startTag.length);
          const actualBlock = normText.slice(sIdx, eIdx + endTag.length).trim();
          const expectedBlock = spec.isAiderConfig
            ? [YAML_MARKER_START, "read:", `  - ${toPosix(spec.workspaceSkillDir)}/SKILL.md`, YAML_MARKER_END].join("\n")
            : readMarkerBlockContent();
          if (actualBlock !== expectedBlock.trim()) {
            issues.push({ target: targetId, path: instrPath, message: `Instruction marker block drifted from latest template. Run "${updateCmd}" to sync installed adapters.` });
          } else {
            checks.push({ target: targetId, kind: "instruction-drift", path: instrPath, ok: true });
          }
        }
      }
    }
  }

  return {
    ok: issues.length === 0,
    mode: isGlobal ? "global" : "workspace",
    cwd,
    homeDir,
    driftChecked: checkDrift,
    installedTargets: ALL_TARGET_IDS.filter((id) => presentTargets.has(id)),
    checks,
    issues,
  };
}

export function updateProdseal(options = {}) {
  const cwd = path.resolve(options.cwd || process.cwd());
  const homeDir = path.resolve(options.homeDir || os.homedir());
  const isGlobal = Boolean(options.global);
  const dryRun = Boolean(options.dryRun);
  const withSkills = Boolean(options.withSkills);
  const explicitTargets = Array.isArray(options.targets) && options.targets.length > 0;
  const explicitSymlink = options.symlink === true;

  if (!fs.existsSync(path.join(CANONICAL_SKILL_DIR, "SKILL.md"))) {
    throw new Error(`Canonical skill missing at ${CANONICAL_SKILL_DIR}`);
  }

  let targets;
  if (explicitTargets) {
    targets = resolveTargets(options.targets, { cwd, homeDir, global: isGlobal }).targets;
  } else {
    targets = doctorProdseal({ cwd, homeDir, global: isGlobal }).installedTargets;
    if (targets.length === 0) {
      return {
        ok: true, mode: isGlobal ? "global" : "workspace", cwd, homeDir, dryRun, targets: [], actions: [],
        warnings: ["No installed ProdSeal targets found. Run `prodseal init` first."], updatedCount: 0,
      };
    }
  }

  const baseDir = isGlobal ? homeDir : cwd;
  const actions = [];
  const warnings = [];
  const updatedSkillDirs = new Set();
  const updatedInstructionFiles = new Set();
  const preState = new Map();

  for (const targetId of targets) {
    const spec = TARGETS[targetId];
    const skillDest = path.join(baseDir, isGlobal ? spec.globalSkillDir : spec.workspaceSkillDir);
    const existingSkill = safeLstat(skillDest);
    const existingRule = !isGlobal && spec.ruleAdapter ? safeLstat(path.join(cwd, spec.ruleAdapter.destRel)) : null;
    const isRulesOnly = !existingSkill && Boolean(existingRule && existingRule.isFile()) && !withSkills;
    preState.set(targetId, { spec, skillDest, existingSkill, existingRule, isRulesOnly });
  }

  for (const targetId of targets) {
    const { spec, skillDest, existingSkill, existingRule, isRulesOnly } = preState.get(targetId);

    if (!isRulesOnly && !updatedSkillDirs.has(skillDest)) {
      updatedSkillDirs.add(skillDest);
      const useSymlink = explicitSymlink || Boolean(existingSkill && existingSkill.isSymbolicLink());
      const res = installSkillDirectory(CANONICAL_SKILL_DIR, skillDest, { symlink: useSymlink, dryRun });
      actions.push({ target: targetId, ...res });
      if (res.warning) warnings.push(res.warning);
    }

    if (!isGlobal && spec.ruleAdapter && (explicitTargets || Boolean(existingRule && existingRule.isFile()))) {
      applyRuleAdapter(targetId, spec, cwd, isRulesOnly, dryRun, actions, warnings);
    }

    if (!isGlobal && spec.instructionFile) {
      const instrPath = path.join(cwd, spec.instructionFile);
      if (!updatedInstructionFiles.has(instrPath)) {
        const instrStat = safeLstat(instrPath);
        if (instrStat && instrStat.isFile()) {
          const current = fs.readFileSync(instrPath, "utf8");
          const startTag = spec.isAiderConfig ? YAML_MARKER_START : MARKER_START;
          const endTag = spec.isAiderConfig ? YAML_MARKER_END : MARKER_END;
          const sIdx = current.indexOf(startTag);
          if (sIdx >= 0 && current.indexOf(endTag, sIdx + startTag.length) >= 0) {
            updatedInstructionFiles.add(instrPath);
            const res = updateInstructionFile(instrPath, Boolean(spec.isAiderConfig), toPosix(spec.workspaceSkillDir), dryRun);
            actions.push({ target: targetId, ...res });
            if (res.warning) warnings.push(res.warning);
          }
        }
      }
    }
  }

  return {
    ok: true, mode: isGlobal ? "global" : "workspace", cwd, homeDir, dryRun, targets, actions, warnings,
    updatedCount: actions.filter((a) => !String(a.action).startsWith("skip-")).length,
  };
}

export function uninstallProdseal(options = {}) {
  const cwd = path.resolve(options.cwd || process.cwd());
  const homeDir = path.resolve(options.homeDir || os.homedir());
  const isGlobal = Boolean(options.global);
  const dryRun = Boolean(options.dryRun);
  const baseDir = isGlobal ? homeDir : cwd;
  const targetIds = options.targets && options.targets.length > 0
    ? resolveTargets(options.targets, { cwd, homeDir, global: isGlobal }).targets
    : ALL_TARGET_IDS;

  const actions = [];
  const removedPaths = new Set();
  const processedInstructions = new Set();

  for (const targetId of targetIds) {
    const spec = TARGETS[targetId];
    const skillPath = path.join(baseDir, isGlobal ? spec.globalSkillDir : spec.workspaceSkillDir);
    const skillLstat = safeLstat(skillPath);

    if (skillLstat !== null && !removedPaths.has(skillPath)) {
      removedPaths.add(skillPath);
      if (!dryRun) {
        if (skillLstat.isSymbolicLink()) fs.unlinkSync(skillPath);
        else fs.rmSync(skillPath, { recursive: true, force: true });
      }
      actions.push({ target: targetId, action: "remove-skill", path: skillPath, dryRun });
    }

    if (!isGlobal && spec.ruleAdapter) {
      const rulePath = path.join(cwd, spec.ruleAdapter.destRel);
      const ruleLstat = safeLstat(rulePath);
      if (ruleLstat && ruleLstat.isFile() && !removedPaths.has(rulePath)) {
        removedPaths.add(rulePath);
        if (!dryRun) fs.unlinkSync(rulePath);
        actions.push({ target: targetId, action: "remove-rule", path: rulePath, dryRun });
      }
    }

    if (!isGlobal && spec.instructionFile) {
      const instrPath = path.join(cwd, spec.instructionFile);
      if (!processedInstructions.has(instrPath)) {
        processedInstructions.add(instrPath);
        const instrStat = safeLstat(instrPath);
        if (instrStat && instrStat.isFile()) {
          const current = fs.readFileSync(instrPath, "utf8");
          const res = removeMarkerBlock(current, spec.isAiderConfig ? YAML_MARKER_START : MARKER_START, spec.isAiderConfig ? YAML_MARKER_END : MARKER_END);
          if (res.changed) {
            if (!dryRun) {
              if (res.isEmpty) fs.unlinkSync(instrPath);
              else fs.writeFileSync(instrPath, res.content, "utf8");
            }
            actions.push({ target: targetId, action: res.isEmpty ? "remove-instruction-file" : "strip-instruction-block", path: instrPath, dryRun });
          }
        }
      }
    }
  }

  return { ok: true, mode: isGlobal ? "global" : "workspace", cwd, homeDir, dryRun, actions };
}

const COMMON_FLAGS = ["--target", "-t", "--global", "-g", "--format", "--json", "--cwd", "-h", "--help"];
const ALLOWED_FLAGS_BY_COMMAND = {
  init: new Set([...COMMON_FLAGS, "--rules-only", "--with-instructions", "--symlink", "--dry-run", "--yes", "-y"]),
  doctor: new Set([...COMMON_FLAGS, "--check-drift"]),
  update: new Set([...COMMON_FLAGS, "--with-skills", "--symlink", "--dry-run", "--yes", "-y"]),
  uninstall: new Set([...COMMON_FLAGS, "--dry-run", "--yes", "-y"]),
};
const BOOLEAN_FLAGS = {
  "-h": "help",
  "--help": "help",
  "-g": "global",
  "--global": "global",
  "--rules-only": "rulesOnly",
  "--with-skills": "withSkills",
  "--with-instructions": "withInstructions",
  "--check-drift": "checkDrift",
  "--symlink": "symlink",
  "--dry-run": "dryRun",
  "-y": "yes",
  "--yes": "yes",
};

function assertAllowedFlag(flagKey, rawArg, commandName) {
  const allowed = ALLOWED_FLAGS_BY_COMMAND[commandName];
  if (allowed && !allowed.has(flagKey)) {
    throw new Error(`Flag "${rawArg}" is not supported for prodseal ${commandName}`);
  }
}

function parseInstallerArgs(argv, commandName) {
  const opts = {
    targets: [], global: false, rulesOnly: false, withSkills: false, withInstructions: false,
    checkDrift: false, symlink: false, dryRun: false, yes: false, format: "text", cwd: process.cwd(), help: false,
  };

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (Object.prototype.hasOwnProperty.call(BOOLEAN_FLAGS, arg)) {
      assertAllowedFlag(arg, arg, commandName);
      opts[BOOLEAN_FLAGS[arg]] = true;
    } else if (arg === "--target" || arg === "-t" || arg.startsWith("--target=")) {
      const isEq = arg.startsWith("--target=");
      assertAllowedFlag(isEq ? "--target" : arg, isEq ? "--target" : arg, commandName);
      const val = isEq ? arg.slice("--target=".length) : argv[++i];
      if (!val || val.trim() === "" || (!isEq && val.startsWith("-")) || val.split(",").map((s) => s.trim()).filter(Boolean).length === 0) {
        throw new Error(`Missing value for ${isEq ? "--target" : arg}`);
      }
      opts.targets.push(val);
    } else if (arg === "--format" || arg.startsWith("--format=")) {
      assertAllowedFlag("--format", "--format", commandName);
      const val = arg === "--format" ? argv[++i] : arg.slice("--format=".length);
      if (val !== "text" && val !== "json") throw new Error(`Invalid --format "${val || ""}". Expected text or json.`);
      opts.format = val;
    } else if (arg === "--json") {
      assertAllowedFlag(arg, arg, commandName);
      opts.format = "json";
    } else if (arg === "--cwd" || arg.startsWith("--cwd=")) {
      const isEq = arg.startsWith("--cwd=");
      assertAllowedFlag("--cwd", "--cwd", commandName);
      const val = isEq ? arg.slice("--cwd=".length) : argv[++i];
      if (!val || val.trim() === "" || (!isEq && val.startsWith("-"))) throw new Error("Missing value for --cwd");
      opts.cwd = val;
    } else if (arg.startsWith("-")) {
      throw new Error(`Unknown flag "${arg}" for prodseal ${commandName}`);
    } else {
      opts.cwd = arg;
    }
  }
  return opts;
}

function writeOut(text) {
  process.stdout.write(`${text}\n`);
}

function writeErr(text) {
  process.stderr.write(`${text}\n`);
}

function formatResultPath(result, targetPath) {
  if (result.mode === "global" && result.homeDir) {
    const rel = path.relative(result.homeDir, targetPath);
    if (rel && !rel.startsWith("..") && !path.isAbsolute(rel)) {
      return `~/${toPosix(rel)}`;
    }
    return toPosix(rel || targetPath);
  }
  const rel = path.relative(result.cwd, targetPath);
  return toPosix(rel || targetPath);
}

function executeInstallerCli(argv, commandName, helpLines, runAction, printText, exitCodeFor = () => 0) {
  let opts;
  try {
    opts = parseInstallerArgs(argv, commandName);
  } catch (err) {
    writeErr(`Error: ${err.message}`);
    return 2;
  }
  if (opts.help) {
    writeOut(helpLines.join("\n"));
    return 0;
  }
  let result;
  try {
    result = runAction(opts);
  } catch (err) {
    if (opts.format === "json") writeOut(JSON.stringify({ ok: false, error: err.message }, null, 2));
    else writeErr(`Error: ${err.message}`);
    return 2;
  }
  if (opts.format === "json") {
    writeOut(JSON.stringify(result, null, 2));
    return exitCodeFor(result);
  }
  printText(result);
  return exitCodeFor(result);
}

export function runInitCli(argv) {
  return executeInstallerCli(
    argv,
    "init",
    [
      "Usage: prodseal init [dir] [options]",
      "",
      "Install ProdSeal skills, rule adapters, and optional instruction marker blocks.",
      "",
      "Options:",
      `  --target <list|all>  Comma-separated targets (${ALL_TARGET_IDS.join(", ")}) or "all"`,
      "  --global             Install into user home skill directories",
      "  --rules-only         Install workspace rule/prompt adapters without copying skill dir",
      "  --with-instructions  Upsert bounded <!-- prodseal:start --> block in AGENTS/CLAUDE/GEMINI/copilot-instructions",
      "  --symlink            Symlink/junction canonical skill directory instead of copying",
      "  --dry-run            Preview all filesystem actions without writing",
      "  --yes                Non-interactive confirmation (CI-friendly)",
      "  --format text|json   Output format (default: text)",
      "  -h, --help           Show this help",
    ],
    installProdseal,
    (result) => {
      const prefix = result.dryRun ? "[dry-run] " : "";
      writeOut(`${prefix}ProdSeal init (${result.mode}) -> targets: ${result.targets.join(", ")}`);
      for (const act of result.actions) {
        writeOut(`  - [${act.target}] ${act.action}: ${formatResultPath(result, act.path)}`);
      }
      for (const w of result.warnings) writeOut(`  ! Warning: ${w}`);
    }
  );
}

export function runDoctorCli(argv) {
  return executeInstallerCli(
    argv,
    "doctor",
    [
      "Usage: prodseal doctor [dir] [options]",
      "",
      "Verify installed ProdSeal skills, adapters, and marker blocks.",
      "",
      "Options:",
      `  --target <list|all>  Restrict verification to specific targets (${ALL_TARGET_IDS.join(", ")}) or "all"`,
      "  --global             Inspect global user home installations",
      "  --check-drift        Check installed skills, rule adapters, and marker blocks for drift",
      "  --format text|json   Output format (default: text)",
      "  -h, --help           Show this help",
    ],
    doctorProdseal,
    (result) => {
      writeOut(
        `ProdSeal doctor (${result.mode}${result.driftChecked ? ", drift check" : ""}): ${result.ok ? "OK" : "ISSUES FOUND"}`
      );
      writeOut(
        `  Installed targets: ${result.installedTargets.length > 0 ? result.installedTargets.join(", ") : "none"}`
      );
      for (const check of result.checks) {
        writeOut(`  + [${check.target}] ${check.kind}: ${formatResultPath(result, check.path)}`);
      }
      for (const issue of result.issues) {
        writeOut(`  x [${issue.target}] ${formatResultPath(result, issue.path)} — ${issue.message}`);
      }
    },
    (result) => (result.ok ? 0 : 1)
  );
}

export function runUpdateCli(argv) {
  return executeInstallerCli(
    argv,
    "update",
    [
      "Usage: prodseal update [dir] [options]",
      "",
      "Refresh installed ProdSeal skills, rule adapters, and existing instruction marker blocks.",
      "",
      "Options:",
      `  --target <list|all>  Comma-separated targets (${ALL_TARGET_IDS.join(", ")}) or "all"`,
      "  --global             Update global user home installations",
      "  --with-skills        Install skill directories even for existing rules-only installs",
      "  --symlink            Symlink/junction canonical skill directory instead of copying",
      "  --dry-run            Preview updates without modifying files",
      "  --yes                Non-interactive confirmation (CI-friendly)",
      "  --format text|json   Output format (default: text)",
      "  -h, --help           Show this help",
    ],
    updateProdseal,
    (result) => {
      const prefix = result.dryRun ? "[dry-run] " : "";
      if (result.targets.length === 0) {
        writeOut(`${prefix}ProdSeal update (${result.mode}): no installed targets found.`);
      } else {
        writeOut(`${prefix}ProdSeal update (${result.mode}) -> targets: ${result.targets.join(", ")}`);
      }
      for (const act of result.actions) {
        writeOut(`  - [${act.target}] ${act.action}: ${formatResultPath(result, act.path)}`);
      }
      for (const w of result.warnings) writeOut(`  ! Warning: ${w}`);
    }
  );
}

export function runUninstallCli(argv) {
  return executeInstallerCli(
    argv,
    "uninstall",
    [
      "Usage: prodseal uninstall [dir] [options]",
      "",
      "Remove ProdSeal skills, rule adapters, and bounded instruction marker blocks non-destructively.",
      "",
      "Options:",
      `  --target <list|all>  Restrict removal to specific targets (${ALL_TARGET_IDS.join(", ")})`,
      "  --global             Remove global user home installations",
      "  --dry-run            Preview removals without modifying files",
      "  --yes                Non-interactive confirmation (CI-friendly)",
      "  --format text|json   Output format (default: text)",
      "  -h, --help           Show this help",
    ],
    uninstallProdseal,
    (result) => {
      const prefix = result.dryRun ? "[dry-run] " : "";
      writeOut(`${prefix}ProdSeal uninstall (${result.mode}): ${result.actions.length} item(s)`);
      for (const act of result.actions) {
        writeOut(`  - [${act.target}] ${act.action}: ${formatResultPath(result, act.path)}`);
      }
    }
  );
}
