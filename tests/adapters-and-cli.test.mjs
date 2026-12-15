import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import {
  CHATGPT_MAX_CHARS,
  RULE_ADAPTER_MAX_BYTES,
  compileAllArtifacts,
  parseZipBuffer,
} from "../scripts/build-adapters.mjs";
import { verifyAdapters } from "../scripts/verify-adapters.mjs";
import {
  ALL_TARGET_IDS,
  MARKER_END,
  MARKER_START,
} from "../src/installer.mjs";
import { createTempRepo, removeTempDir } from "./fixtures/fixture-factory.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, "..");
const CLI_PATH = path.join(REPO_ROOT, "bin", "cli.mjs");
const VERIFY_SCRIPT = path.join(REPO_ROOT, "scripts", "verify-adapters.mjs");

function runNode(scriptPath, args, cwd = REPO_ROOT) {
  return spawnSync(process.execPath, [scriptPath, ...args], {
    cwd,
    encoding: "utf8",
  });
}

describe("adapters & build verification", () => {
  it("passes verify-adapters.mjs --check with zero errors and zero hardcoded user paths", () => {
    const res = verifyAdapters(REPO_ROOT);
    assert.equal(res.ok, true, `verifyAdapters failed:\n${res.errors.join("\n")}`);

    const cliCheck = runNode(VERIFY_SCRIPT, ["--check"]);
    assert.equal(cliCheck.status, 0, cliCheck.stderr || cliCheck.stdout);
  });

  it("builds a byte-deterministic dist/claude-skill.zip with mandatory prodseal/ top-level prefix", () => {
    const zipDisk = fs.readFileSync(path.join(REPO_ROOT, "dist", "claude-skill.zip"));
    const compiled1 = compileAllArtifacts(REPO_ROOT);
    const compiled2 = compileAllArtifacts(REPO_ROOT);

    const zip1 = compiled1.get("dist/claude-skill.zip");
    const zip2 = compiled2.get("dist/claude-skill.zip");
    assert.ok(zip1.equals(zip2), "re-compiling ZIP must produce identical bytes");
    assert.ok(zipDisk.equals(zip1), "on-disk dist/claude-skill.zip must match compiler output");

    const parsed = parseZipBuffer(zipDisk);
    assert.ok(parsed.entries.length >= 6, "ZIP should bundle SKILL.md, references, scripts, and template");
    assert.ok(parsed.entries.every((e) => e.name.startsWith("prodseal/")), "all ZIP entries must start with prodseal/");
    assert.ok(parsed.entries.some((e) => e.name === "prodseal/SKILL.md"), "ZIP must include prodseal/SKILL.md");
  });

  it("enforces ChatGPT <= 7,800 char ceiling and <= 24,000 byte rule adapter ceiling", () => {
    const chatGptText = fs.readFileSync(
      path.join(REPO_ROOT, "dist", "chatgpt-project-instructions.md"),
      "utf8"
    );
    assert.ok(
      chatGptText.length <= CHATGPT_MAX_CHARS,
      `ChatGPT instructions ${chatGptText.length} exceeds ${CHATGPT_MAX_CHARS}`
    );

    const adaptersDir = path.join(REPO_ROOT, "dist", "adapters");
    const stack = [adaptersDir];
    let adapterCount = 0;
    while (stack.length > 0) {
      const cur = stack.pop();
      for (const entry of fs.readdirSync(cur, { withFileTypes: true })) {
        const full = path.join(cur, entry.name);
        if (entry.isDirectory()) stack.push(full);
        else {
          adapterCount += 1;
          const bytes = fs.statSync(full).size;
          assert.ok(bytes <= RULE_ADAPTER_MAX_BYTES, `${full} is ${bytes} bytes (> ${RULE_ADAPTER_MAX_BYTES})`);
        }
      }
    }
    assert.ok(adapterCount >= 7, "expected all 7 adapter files under dist/adapters/");
  });

  it("verifies brand SVGs and exact 1280x640 PNG social-preview dimensions", () => {
    for (const rel of ["assets/logo.svg", "assets/banner-dark.svg", "assets/banner-light.svg"]) {
      const svg = fs.readFileSync(path.join(REPO_ROOT, rel), "utf8");
      assert.match(svg, /^<svg\b/);
      assert.match(svg, /<\/svg>\s*$/);
      // Allow only the standard SVG XML namespace URL; disallow external font/image URLs
      const externalUrls = (svg.match(/https?:\/\/[^\s"'<>]+/gi) || []).filter(
        (u) => u !== "http://www.w3.org/2000/svg"
      );
      assert.deepEqual(externalUrls, [], `${rel} must not reference external URLs`);
    }

    const png = fs.readFileSync(path.join(REPO_ROOT, "assets", "social-preview.png"));
    assert.equal(png.subarray(0, 8).toString("hex"), "89504e470d0a1a0a", "invalid PNG signature");
    assert.equal(png.readUInt32BE(16), 1280, "social-preview.png width must be 1280");
    assert.equal(png.readUInt32BE(20), 640, "social-preview.png height must be 640");
  });
});

describe("CLI init, doctor, uninstall & --dry-run across all 12 targets", () => {
  it("handles --help, --version, and unknown command exit codes", () => {
    const pkg = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, "package.json"), "utf8"));
    assert.equal(runNode(CLI_PATH, ["--help"]).status, 0);
    const ver = runNode(CLI_PATH, ["--version"]);
    assert.equal(ver.status, 0);
    assert.equal(ver.stdout.trim(), `prodseal v${pkg.version}`);
    assert.equal(runNode(CLI_PATH, ["not-a-real-cmd"]).status, 2);
  });

  it("performs --dry-run without writing any files", () => {
    const dir = createTempRepo("cli-dry-run", {
      "README.md": "# Empty Project\n",
    });
    try {
      const res = runNode(CLI_PATH, ["init", dir, "--target", "all", "--with-instructions", "--dry-run"]);
      assert.equal(res.status, 0, res.stderr);
      const entries = fs.readdirSync(dir);
      assert.deepEqual(entries, ["README.md"], "--dry-run must not write any files or directories");
    } finally {
      removeTempDir(dir);
    }
  });

  it("installs all 12 targets idempotently, passes doctor, preserves user content in marker blocks, and uninstalls cleanly", () => {
    assert.equal(ALL_TARGET_IDS.length, 12);
    const userHeader = "# Custom Team Rules\nKeep this untouched before.\n";
    const userFooter = "\nKeep this untouched after.\n";
    const dir = createTempRepo("cli-12-targets", {
      "AGENTS.md": `${userHeader}${userFooter}`,
      "CLAUDE.md": `${userHeader}${userFooter}`,
      ".github/copilot-instructions.md": `${userHeader}${userFooter}`,
      ".aider.conf.yml": "model: sonnet\n",
    });

    try {
      // 1. Initial install across all 12 targets with instruction marker blocks
      const init1 = runNode(CLI_PATH, ["init", dir, "--target", "all", "--with-instructions", "--yes"]);
      assert.equal(init1.status, 0, init1.stderr || init1.stdout);

      // Verify key skill & adapter paths across all 12 platforms
      const expectedPaths = [
        ".agents/skills/prodseal/SKILL.md",
        ".claude/skills/prodseal/SKILL.md",
        ".codex/skills/prodseal/SKILL.md",
        ".cursor/skills/prodseal/SKILL.md",
        ".cursor/rules/prodseal.mdc",
        ".github/skills/prodseal/SKILL.md",
        ".github/prompts/prodseal.prompt.md",
        ".gemini/skills/prodseal/SKILL.md",
        ".windsurf/skills/prodseal/SKILL.md",
        ".windsurf/rules/prodseal.md",
        ".cline/skills/prodseal/SKILL.md",
        ".clinerules/prodseal.md",
        ".roo/skills/prodseal/SKILL.md",
        ".roo/rules/prodseal.md",
        ".opencode/skills/prodseal/SKILL.md",
        ".continue/rules/prodseal.md",
        ".aider.conf.yml",
      ];
      for (const rel of expectedPaths) {
        assert.equal(fs.existsSync(path.join(dir, rel)), true, `expected installed path: ${rel}`);
      }

      // 2. Re-run init to verify strict idempotency on marker blocks
      const agentsAfterFirst = fs.readFileSync(path.join(dir, "AGENTS.md"), "utf8");
      assert.ok(agentsAfterFirst.includes(MARKER_START));
      assert.ok(agentsAfterFirst.includes(MARKER_END));
      assert.ok(agentsAfterFirst.includes("Keep this untouched before."));
      assert.ok(agentsAfterFirst.includes("Keep this untouched after."));

      const init2 = runNode(CLI_PATH, ["init", dir, "--target", "all", "--with-instructions", "--yes"]);
      assert.equal(init2.status, 0, init2.stderr || init2.stdout);
      const agentsAfterSecond = fs.readFileSync(path.join(dir, "AGENTS.md"), "utf8");
      assert.equal(agentsAfterSecond, agentsAfterFirst, "second init must be byte-identical (idempotent)");
      assert.equal(
        agentsAfterSecond.split(MARKER_START).length - 1,
        1,
        "marker block must never duplicate on repeated init"
      );

      // 3. Doctor must pass across all 12 installed targets
      const docRun = runNode(CLI_PATH, ["doctor", dir, "--target", "all"]);
      assert.equal(docRun.status, 0, docRun.stderr || docRun.stdout);

      // 4. Uninstall must remove ProdSeal files while preserving user content in instruction files
      const uninst = runNode(CLI_PATH, ["uninstall", dir, "--target", "all", "--yes"]);
      assert.equal(uninst.status, 0, uninst.stderr || uninst.stdout);

      for (const rel of [
        ".agents/skills/prodseal",
        ".claude/skills/prodseal",
        ".cursor/rules/prodseal.mdc",
        ".github/prompts/prodseal.prompt.md",
        ".windsurf/rules/prodseal.md",
        ".clinerules/prodseal.md",
        ".roo/rules/prodseal.md",
        ".continue/rules/prodseal.md",
      ]) {
        assert.equal(fs.existsSync(path.join(dir, rel)), false, `uninstall should remove ${rel}`);
      }

      const agentsFinal = fs.readFileSync(path.join(dir, "AGENTS.md"), "utf8");
      assert.equal(agentsFinal.includes(MARKER_START), false, "marker start must be removed on uninstall");
      assert.ok(agentsFinal.includes("Keep this untouched before."), "user content before marker must remain");
      assert.ok(agentsFinal.includes("Keep this untouched after."), "user content after marker must remain");

      const aiderFinal = fs.readFileSync(path.join(dir, ".aider.conf.yml"), "utf8");
      assert.ok(aiderFinal.includes("model: sonnet"), "user aider config must remain intact");
      assert.equal(aiderFinal.includes("# prodseal:start"), false, "aider marker block must be removed");
    } finally {
      removeTempDir(dir);
    }
  });
});
