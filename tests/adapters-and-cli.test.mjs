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
import { verifyAdapters, verifyRelativeMarkdownLinks } from "../scripts/verify-adapters.mjs";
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

  it("verifies relative Markdown links across REPO_ROOT and catches broken or escaping links in temp fixtures", () => {
    const repoRes = verifyRelativeMarkdownLinks(REPO_ROOT);
    assert.deepEqual(repoRes.errors, [], `unexpected broken markdown links:\n${repoRes.errors.join("\n")}`);
    assert.ok(repoRes.filesChecked >= 10, `expected >= 10 markdown files checked, got ${repoRes.filesChecked}`);
    assert.ok(repoRes.linksChecked >= 20, `expected >= 20 relative links checked, got ${repoRes.linksChecked}`);

    const tmp = createTempRepo("md-links", {
      "docs/guide.md": "# Guide\n",
      "README.md": [
        "[Valid Guide](docs/guide.md#intro)",
        "[Broken Guide](docs/missing-guide.md)",
        "[Escapes Root](../../outside/secret.md)",
        "Inline `[ignored](docs/nope-inline.md)` should be skipped.",
        "```markdown",
        "[Fenced Ignored](docs/nope-fenced.md)",
        "```",
      ].join("\n"),
    });

    try {
      const badRes = verifyRelativeMarkdownLinks(tmp);
      assert.equal(badRes.errors.length, 2, `expected exactly 2 errors, got: ${badRes.errors.join("; ")}`);
      assert.ok(badRes.errors.some((e) => /broken relative markdown link.*missing-guide\.md/.test(e)));
      assert.ok(badRes.errors.some((e) => /escapes repository root/.test(e)));
    } finally {
      removeTempDir(tmp);
    }
  });

  it("ensures compiled dist/adapters/** files contain no leftover <SKILL_DIR> or ./references/ tokens", () => {
    const adaptersDir = path.join(REPO_ROOT, "dist", "adapters");
    const files = [];
    const stack = [adaptersDir];
    while (stack.length > 0) {
      const cur = stack.pop();
      for (const entry of fs.readdirSync(cur, { withFileTypes: true })) {
        const full = path.join(cur, entry.name);
        if (entry.isDirectory()) stack.push(full);
        else if (entry.isFile()) files.push(full);
      }
    }
    assert.ok(files.length >= 7, `expected >= 7 compiled files under dist/adapters/, got ${files.length}`);
    for (const full of files) {
      const text = fs.readFileSync(full, "utf8");
      assert.equal(text.includes("<SKILL_DIR>"), false, `${full} still contains <SKILL_DIR>`);
      assert.equal(text.includes("./references/"), false, `${full} still contains ./references/`);
    }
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

  it("detects drift via doctor --check-drift and restores installed targets cleanly with update without adding unrequested targets", () => {
    const dir = createTempRepo("cli-drift-update", {
      "README.md": "# Drift Test\n",
    });

    try {
      // 1. Install cursor,claude with instruction marker blocks
      const initRes = runNode(CLI_PATH, [
        "init", dir, "--target", "cursor,claude", "--with-instructions", "--yes",
      ]);
      assert.equal(initRes.status, 0, initRes.stderr || initRes.stdout);

      // 2. Clean install passes doctor --check-drift
      const cleanDrift = runNode(CLI_PATH, ["doctor", dir, "--check-drift"]);
      assert.equal(cleanDrift.status, 0, cleanDrift.stderr || cleanDrift.stdout);

      // 3. Tamper with installed SKILL.md and .cursor/rules/prodseal.mdc
      const cursorSkillMd = path.join(dir, ".cursor", "skills", "prodseal", "SKILL.md");
      const cursorRuleMdc = path.join(dir, ".cursor", "rules", "prodseal.mdc");
      fs.appendFileSync(cursorSkillMd, "\n<!-- tampered skill drift -->\n", "utf8");
      fs.appendFileSync(cursorRuleMdc, "\n<!-- tampered rule drift -->\n", "utf8");

      // Default doctor passes basic structural check
      const basicDoc = runNode(CLI_PATH, ["doctor", dir]);
      assert.equal(basicDoc.status, 0, basicDoc.stderr || basicDoc.stdout);

      // doctor --check-drift fails with exit 1 and reports drift + update hint
      const failDrift = runNode(CLI_PATH, ["doctor", dir, "--check-drift"]);
      assert.equal(failDrift.status, 1, "doctor --check-drift must exit 1 on tampered files");
      assert.match(failDrift.stdout, /drifted/i);
      assert.match(failDrift.stdout, /prodseal update/i);

      // 4. Run prodseal update and verify only installed targets (cursor,claude) are refreshed
      const updRes = runNode(CLI_PATH, ["update", dir, "--format", "json", "--yes"]);
      assert.equal(updRes.status, 0, updRes.stderr || updRes.stdout);
      const updJson = JSON.parse(updRes.stdout);
      assert.equal(updJson.ok, true);
      assert.deepEqual([...updJson.targets].sort(), ["claude", "cursor"]);

      // Must NOT install unrequested targets or new instruction files
      assert.equal(fs.existsSync(path.join(dir, ".agents")), false, "update must not install unrequested antigravity target");
      assert.equal(fs.existsSync(path.join(dir, ".windsurf")), false, "update must not install unrequested windsurf target");
      assert.equal(fs.existsSync(path.join(dir, "GEMINI.md")), false, "update must not add new instruction files");
      assert.equal(fs.existsSync(path.join(dir, ".github", "copilot-instructions.md")), false);

      // 5. doctor --check-drift passes again after update
      const postDrift = runNode(CLI_PATH, ["doctor", dir, "--check-drift"]);
      assert.equal(postDrift.status, 0, postDrift.stderr || postDrift.stdout);
    } finally {
      removeTempDir(dir);
    }
  });

  it("isolates shared .agents/ installs across init, doctor, and update, enforces doctor --target filtering, and exits 2 on invalid flags/targets", () => {
    const dir = createTempRepo("cli-shared-agents-flags", {
      "README.md": "# Shared .agents Test\n",
    });

    try {
      // 1. init --target antigravity -> doctor --format json reports ONLY ["antigravity"] -> update --yes does NOT create .continue/rules/prodseal.md
      const initAg = runNode(CLI_PATH, ["init", dir, "--target", "antigravity", "--yes"]);
      assert.equal(initAg.status, 0, initAg.stderr || initAg.stdout);

      const docAg = runNode(CLI_PATH, ["doctor", dir, "--format", "json"]);
      assert.equal(docAg.status, 0, docAg.stderr || docAg.stdout);
      const docAgJson = JSON.parse(docAg.stdout);
      assert.equal(docAgJson.ok, true);
      assert.deepEqual(docAgJson.installedTargets, ["antigravity"]);

      const updAg = runNode(CLI_PATH, ["update", dir, "--yes"]);
      assert.equal(updAg.status, 0, updAg.stderr || updAg.stdout);
      assert.equal(
        fs.existsSync(path.join(dir, ".continue", "rules", "prodseal.md")),
        false,
        "update must not create .continue/rules/prodseal.md for antigravity-only install"
      );

      // 2. doctor --target cursor ignores drifted claude skill
      const initPair = runNode(CLI_PATH, ["init", dir, "--target", "cursor,claude", "--yes"]);
      assert.equal(initPair.status, 0, initPair.stderr || initPair.stdout);
      const claudeSkillMd = path.join(dir, ".claude", "skills", "prodseal", "SKILL.md");
      fs.appendFileSync(claudeSkillMd, "\n<!-- drifted claude skill -->\n", "utf8");

      const docCursor = runNode(CLI_PATH, ["doctor", dir, "--target", "cursor", "--check-drift", "--format", "json"]);
      assert.equal(docCursor.status, 0, docCursor.stderr || docCursor.stdout);
      const docCursorJson = JSON.parse(docCursor.stdout);
      assert.equal(docCursorJson.ok, true);
      assert.deepEqual(docCursorJson.installedTargets, ["cursor"]);

      const docClaude = runNode(CLI_PATH, ["doctor", dir, "--target", "claude", "--check-drift", "--format", "json"]);
      assert.equal(docClaude.status, 1, "doctor --target claude --check-drift must detect tampered claude skill");

      // 3. Strict flag and target validation exits 2
      assert.equal(runNode(CLI_PATH, ["doctor", dir, "--target", "bogus"]).status, 2);
      assert.equal(runNode(CLI_PATH, ["init", dir, "--target="]).status, 2);
      assert.equal(runNode(CLI_PATH, ["update", dir, "--rules-only"]).status, 2);
    } finally {
      removeTempDir(dir);
    }
  });
});
