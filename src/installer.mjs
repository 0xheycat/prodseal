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
    ruleAdapter: {
      sourceRel: path.join("cursor", "prodseal.mdc"),
      destRel: path.join(".cursor", "rules", "prodseal.mdc"),
    },
    instructionFile: "AGENTS.md",
  },
  copilot: {
    id: "copilot",
    label: "GitHub Copilot",
    workspaceMarkers: [".github"],
    globalMarkers: [".copilot"],
    workspaceSkillDir: path.join(".github", "skills", "prodseal"),
    globalSkillDir: path.join(".copilot", "skills", "prodseal"),
    ruleAdapter: {
      sourceRel: path.join("copilot", "prodseal.prompt.md"),
      destRel: path.join(".github", "prompts", "prodseal.prompt.md"),
    },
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
    ruleAdapter: {
      sourceRel: path.join("windsurf", "prodseal.md"),
      destRel: path.join(".windsurf", "rules", "prodseal.md"),
    },
    instructionFile: null,
  },
  cline: {
    id: "cline",
    label: "Cline",
    workspaceMarkers: [".cline", ".clinerules"],
    globalMarkers: [".cline"],
    workspaceSkillDir: path.join(".cline", "skills", "prodseal"),
    globalSkillDir: path.join(".cline", "skills", "prodseal"),
    ruleAdapter: {
      sourceRel: path.join("cline", "prodseal.md"),
      destRel: path.join(".clinerules", "prodseal.md"),
      guardLegacyFile: ".clinerules",
    },
    instructionFile: null,
  },
  roo: {
    id: "roo",
    label: "Roo Code",
    workspaceMarkers: [".roo", ".roorules"],
    globalMarkers: [".roo"],
    workspaceSkillDir: path.join(".roo", "skills", "prodseal"),
    globalSkillDir: path.join(".roo", "skills", "prodseal"),
    ruleAdapter: {
      sourceRel: path.join("roo", "prodseal.md"),
      destRel: path.join(".roo", "rules", "prodseal.md"),
    },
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
    ruleAdapter: {
      sourceRel: path.join("continue", "prodseal.md"),
      destRel: path.join(".continue", "rules", "prodseal.md"),
    },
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

function safeLstat(targetPath) {
  try {
    return fs.lstatSync(targetPath);
  } catch (err) {
    if (err && (err.code === "ENOENT" || err.code === "ENOTDIR")) {
      return null;
    }
    throw err;
  }
}

function safeStat(targetPath) {
  try {
    return fs.statSync(targetPath);
  } catch (err) {
    if (err && (err.code === "ENOENT" || err.code === "ENOTDIR")) {
      return null;
    }
    throw err;
  }
}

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
    for (const raw of requestedTargets) {
      const parts = String(raw).split(",").map((s) => s.trim()).filter(Boolean);
      for (const part of parts) {
        const norm = normalizeTargetName(part);
        if (norm === "all") {
          for (const id of ALL_TARGET_IDS) {
            if (!seen.has(id)) {
              seen.add(id);
              out.push(id);
            }
          }
          continue;
        }
        if (!TARGETS[norm]) {
          throw new Error(
            `Unknown target "${part}". Valid targets: all, ${ALL_TARGET_IDS.join(", ")}`
          );
        }
        if (!seen.has(norm)) {
          seen.add(norm);
          out.push(norm);
        }
      }
    }
    return { targets: out, autoDetected: false };
  }

  const detected = detectTargets(cwd, { global: isGlobal, homeDir });
  if (detected.length > 0) {
    return { targets: detected, autoDetected: true };
  }
  return { targets: ["antigravity"], autoDetected: true };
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
      const adapterDest = path.join(cwd, spec.ruleAdapter.destRel);
      let blockedByLegacy = false;
      if (spec.ruleAdapter.guardLegacyFile) {
        const guardPath = path.join(cwd, spec.ruleAdapter.guardLegacyFile);
        const guardStat = safeLstat(guardPath);
        if (guardStat && !guardStat.isDirectory()) {
          blockedByLegacy = true;
          const msg = `Skipped ${spec.ruleAdapter.destRel} because ${spec.ruleAdapter.guardLegacyFile} is an existing regular file (preserved non-destructively).`;
          warnings.push(msg);
          actions.push({
            target: targetId,
            action: "skip-rule",
            path: adapterDest,
            warning: msg,
            dryRun,
          });
        }
      }

      if (!blockedByLegacy) {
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

export function doctorProdseal(options = {}) {
  const cwd = path.resolve(options.cwd || process.cwd());
  const homeDir = path.resolve(options.homeDir || os.homedir());
  const isGlobal = Boolean(options.global);
  const baseDir = isGlobal ? homeDir : cwd;

  const installedTargets = [];
  const checks = [];
  const issues = [];
  const checkedSkillDirs = new Set();
  const checkedInstructions = new Set();

  for (const targetId of ALL_TARGET_IDS) {
    const spec = TARGETS[targetId];
    const skillRel = isGlobal ? spec.globalSkillDir : spec.workspaceSkillDir;
    const skillPath = path.join(baseDir, skillRel);
    const skillLstat = safeLstat(skillPath);
    let targetPresent = false;

    if (skillLstat !== null) {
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
            issues.push({
              target: targetId,
              path: skillPath,
              message: `Missing required skill files: ${missing.join(", ")}`,
            });
          } else {
            const mdText = fs.readFileSync(skillMd, "utf8");
            const hasName = /^name:\s*prodseal\s*$/m.test(mdText);
            if (!hasName) {
              issues.push({
                target: targetId,
                path: skillMd,
                message: 'SKILL.md missing frontmatter "name: prodseal".',
              });
            } else {
              checks.push({
                target: targetId,
                kind: "skill",
                path: skillPath,
                mode: skillLstat.isSymbolicLink() ? "symlink" : "copy",
                ok: true,
              });
            }
          }
        }
      }
    }

    if (!isGlobal && spec.ruleAdapter) {
      const rulePath = path.join(cwd, spec.ruleAdapter.destRel);
      const ruleStat = safeLstat(rulePath);
      if (ruleStat && ruleStat.isFile()) {
        targetPresent = true;
        const bytes = fs.statSync(rulePath).size;
        if (bytes > RULE_MAX_BYTES) {
          issues.push({
            target: targetId,
            path: rulePath,
            message: `Rule adapter exceeds ${RULE_MAX_BYTES} bytes (${bytes} bytes).`,
          });
        } else {
          checks.push({ target: targetId, kind: "rule", path: rulePath, bytes, ok: true });
        }
      }
    }

    if (!isGlobal && spec.instructionFile) {
      const instrPath = path.join(cwd, spec.instructionFile);
      if (!checkedInstructions.has(instrPath)) {
        const instrStat = safeLstat(instrPath);
        if (instrStat && instrStat.isFile()) {
          const text = fs.readFileSync(instrPath, "utf8");
          const startTag = spec.isAiderConfig ? YAML_MARKER_START : MARKER_START;
          const endTag = spec.isAiderConfig ? YAML_MARKER_END : MARKER_END;
          const startCount = text.split(startTag).length - 1;
          const endCount = text.split(endTag).length - 1;
          if (startCount > 0 || endCount > 0) {
            checkedInstructions.add(instrPath);
            targetPresent = true;
            if (startCount !== 1 || endCount !== 1) {
              issues.push({
                target: targetId,
                path: instrPath,
                message: `Malformed prodseal marker block (start=${startCount}, end=${endCount}).`,
              });
            } else {
              checks.push({ target: targetId, kind: "instruction-block", path: instrPath, ok: true });
            }
          }
        }
      }
    }

    if (targetPresent) {
      installedTargets.push(targetId);
    }
  }

  return {
    ok: issues.length === 0,
    mode: isGlobal ? "global" : "workspace",
    cwd,
    homeDir,
    installedTargets,
    checks,
    issues,
  };
}

export function uninstallProdseal(options = {}) {
  const cwd = path.resolve(options.cwd || process.cwd());
  const homeDir = path.resolve(options.homeDir || os.homedir());
  const isGlobal = Boolean(options.global);
  const dryRun = Boolean(options.dryRun);
  const baseDir = isGlobal ? homeDir : cwd;

  const targetIds =
    options.targets && options.targets.length > 0
      ? resolveTargets(options.targets, { cwd, homeDir, global: isGlobal }).targets
      : ALL_TARGET_IDS;

  const actions = [];
  const removedPaths = new Set();
  const processedInstructions = new Set();

  for (const targetId of targetIds) {
    const spec = TARGETS[targetId];
    const skillRel = isGlobal ? spec.globalSkillDir : spec.workspaceSkillDir;
    const skillPath = path.join(baseDir, skillRel);
    const skillLstat = safeLstat(skillPath);

    if (skillLstat !== null && !removedPaths.has(skillPath)) {
      removedPaths.add(skillPath);
      if (!dryRun) {
        if (skillLstat.isSymbolicLink()) {
          fs.unlinkSync(skillPath);
        } else {
          fs.rmSync(skillPath, { recursive: true, force: true });
        }
      }
      actions.push({ target: targetId, action: "remove-skill", path: skillPath, dryRun });
    }

    if (!isGlobal && spec.ruleAdapter) {
      const rulePath = path.join(cwd, spec.ruleAdapter.destRel);
      const ruleLstat = safeLstat(rulePath);
      if (ruleLstat && ruleLstat.isFile() && !removedPaths.has(rulePath)) {
        removedPaths.add(rulePath);
        if (!dryRun) {
          fs.unlinkSync(rulePath);
        }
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
          const startTag = spec.isAiderConfig ? YAML_MARKER_START : MARKER_START;
          const endTag = spec.isAiderConfig ? YAML_MARKER_END : MARKER_END;
          const res = removeMarkerBlock(current, startTag, endTag);
          if (res.changed) {
            if (!dryRun) {
              if (res.isEmpty) {
                fs.unlinkSync(instrPath);
              } else {
                fs.writeFileSync(instrPath, res.content, "utf8");
              }
            }
            actions.push({
              target: targetId,
              action: res.isEmpty ? "remove-instruction-file" : "strip-instruction-block",
              path: instrPath,
              dryRun,
            });
          }
        }
      }
    }
  }

  return {
    ok: true,
    mode: isGlobal ? "global" : "workspace",
    cwd,
    homeDir,
    dryRun,
    actions,
  };
}

function parseInstallerArgs(argv, commandName) {
  const opts = {
    targets: [],
    global: false,
    rulesOnly: false,
    withInstructions: false,
    symlink: false,
    dryRun: false,
    yes: false,
    format: "text",
    cwd: process.cwd(),
    help: false,
  };

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "-h" || arg === "--help") {
      opts.help = true;
    } else if (arg === "--target" || arg === "-t") {
      const val = argv[i + 1];
      if (!val || val.startsWith("-")) {
        throw new Error(`Missing value for ${arg}`);
      }
      opts.targets.push(val);
      i += 1;
    } else if (arg.startsWith("--target=")) {
      opts.targets.push(arg.slice("--target=".length));
    } else if (arg === "--global" || arg === "-g") {
      opts.global = true;
    } else if (arg === "--rules-only") {
      opts.rulesOnly = true;
    } else if (arg === "--with-instructions") {
      opts.withInstructions = true;
    } else if (arg === "--symlink") {
      opts.symlink = true;
    } else if (arg === "--dry-run") {
      opts.dryRun = true;
    } else if (arg === "--yes" || arg === "-y") {
      opts.yes = true;
    } else if (arg === "--format") {
      const val = argv[i + 1];
      if (val !== "text" && val !== "json") {
        throw new Error(`Invalid --format "${val || ""}". Expected text or json.`);
      }
      opts.format = val;
      i += 1;
    } else if (arg.startsWith("--format=")) {
      const val = arg.slice("--format=".length);
      if (val !== "text" && val !== "json") {
        throw new Error(`Invalid --format "${val}". Expected text or json.`);
      }
      opts.format = val;
    } else if (arg === "--json") {
      opts.format = "json";
    } else if (arg === "--cwd") {
      const val = argv[i + 1];
      if (!val || val.startsWith("-")) {
        throw new Error("Missing value for --cwd");
      }
      opts.cwd = val;
      i += 1;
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

export function runInitCli(argv) {
  let opts;
  try {
    opts = parseInstallerArgs(argv, "init");
  } catch (err) {
    writeErr(`Error: ${err.message}`);
    return 2;
  }

  if (opts.help) {
    writeOut(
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
      ].join("\n")
    );
    return 0;
  }

  let result;
  try {
    result = installProdseal(opts);
  } catch (err) {
    if (opts.format === "json") {
      writeOut(JSON.stringify({ ok: false, error: err.message }, null, 2));
    } else {
      writeErr(`Error: ${err.message}`);
    }
    return 2;
  }

  if (opts.format === "json") {
    writeOut(JSON.stringify(result, null, 2));
    return 0;
  }

  const prefix = result.dryRun ? "[dry-run] " : "";
  writeOut(`${prefix}ProdSeal init (${result.mode}) -> targets: ${result.targets.join(", ")}`);
  for (const act of result.actions) {
    const rel = path.relative(result.cwd, act.path) || act.path;
    writeOut(`  - [${act.target}] ${act.action}: ${toPosix(rel)}`);
  }
  for (const w of result.warnings) {
    writeOut(`  ! Warning: ${w}`);
  }
  return 0;
}

export function runDoctorCli(argv) {
  let opts;
  try {
    opts = parseInstallerArgs(argv, "doctor");
  } catch (err) {
    writeErr(`Error: ${err.message}`);
    return 2;
  }

  if (opts.help) {
    writeOut(
      [
        "Usage: prodseal doctor [dir] [options]",
        "",
        "Verify installed ProdSeal skills, adapters, and marker blocks.",
        "",
        "Options:",
        "  --global             Inspect global user home installations",
        "  --format text|json   Output format (default: text)",
        "  -h, --help           Show this help",
      ].join("\n")
    );
    return 0;
  }

  const result = doctorProdseal(opts);
  if (opts.format === "json") {
    writeOut(JSON.stringify(result, null, 2));
    return result.ok ? 0 : 1;
  }

  writeOut(`ProdSeal doctor (${result.mode}): ${result.ok ? "OK" : "ISSUES FOUND"}`);
  writeOut(
    `  Installed targets: ${result.installedTargets.length > 0 ? result.installedTargets.join(", ") : "none"}`
  );
  for (const check of result.checks) {
    const rel = path.relative(result.cwd, check.path) || check.path;
    writeOut(`  + [${check.target}] ${check.kind}: ${toPosix(rel)}`);
  }
  for (const issue of result.issues) {
    const rel = path.relative(result.cwd, issue.path) || issue.path;
    writeOut(`  x [${issue.target}] ${toPosix(rel)} — ${issue.message}`);
  }
  return result.ok ? 0 : 1;
}

export function runUninstallCli(argv) {
  let opts;
  try {
    opts = parseInstallerArgs(argv, "uninstall");
  } catch (err) {
    writeErr(`Error: ${err.message}`);
    return 2;
  }

  if (opts.help) {
    writeOut(
      [
        "Usage: prodseal uninstall [dir] [options]",
        "",
        "Remove ProdSeal skills, rule adapters, and bounded instruction marker blocks non-destructively.",
        "",
        "Options:",
        `  --target <list|all>  Restrict removal to specific targets (${ALL_TARGET_IDS.join(", ")})`,
        "  --global             Remove global user home installations",
        "  --dry-run            Preview removals without modifying files",
        "  --format text|json   Output format (default: text)",
        "  -h, --help           Show this help",
      ].join("\n")
    );
    return 0;
  }

  let result;
  try {
    result = uninstallProdseal(opts);
  } catch (err) {
    if (opts.format === "json") {
      writeOut(JSON.stringify({ ok: false, error: err.message }, null, 2));
    } else {
      writeErr(`Error: ${err.message}`);
    }
    return 2;
  }

  if (opts.format === "json") {
    writeOut(JSON.stringify(result, null, 2));
    return 0;
  }

  const prefix = result.dryRun ? "[dry-run] " : "";
  writeOut(`${prefix}ProdSeal uninstall (${result.mode}): ${result.actions.length} item(s)`);
  for (const act of result.actions) {
    const rel = path.relative(result.cwd, act.path) || act.path;
    writeOut(`  - [${act.target}] ${act.action}: ${toPosix(rel)}`);
  }
  return 0;
}
