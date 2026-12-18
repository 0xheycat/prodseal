import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { PILLARS } from "../skills/prodseal/scripts/rules-catalog.mjs";
import {
  formatScoreReport,
  scoreAudit,
} from "../skills/prodseal/scripts/score-audit.mjs";
import { createTempRepo, removeTempDir } from "./fixtures/fixture-factory.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, "..");
const CLI_PATH = path.join(REPO_ROOT, "bin", "cli.mjs");

function emptyScanReport(overrides = {}) {
  return {
    tool: "prodseal",
    version: "1.0.0",
    findings: {
      secrets_and_env: [],
      gate_bypasses: [],
      security_sinks: [],
      placeholders_and_slop: [],
      ui_css_traps: [],
      oversized_assets: [],
      architecture_hygiene: [],
      ...(overrides.findings || {}),
    },
  };
}

describe("score-audit: deterministic 5-pillar weights and verdict invariants", () => {
  it("defines 5 pillars totaling exactly 100 points", () => {
    assert.equal(PILLARS.length, 5);
    const weightMap = Object.fromEntries(PILLARS.map((p) => [p.id, p.maxPoints]));
    assert.deepEqual(weightMap, {
      build_types_tests: 20,
      architecture_dead_code: 15,
      copy_slop_brand: 15,
      security_data_reliability: 25,
      domain_excellence: 25,
    });
    const total = PILLARS.reduce((sum, p) => sum + p.maxPoints, 0);
    assert.equal(total, 100);
  });

  it("returns 100/100 SHIP READY when clean and all gates pass", () => {
    const res = scoreAudit(emptyScanReport(), {
      build: { status: "pass", exitCode: 0 },
      typecheck: { status: "pass", exitCode: 0 },
      test: { status: "pass", exitCode: 0 },
      lint: { status: "pass", exitCode: 0 },
      deps: { status: "pass", exitCode: 0 },
      runtime: { status: "pass", exitCode: 0 },
    });
    assert.equal(res.totalScore, 100);
    assert.equal(res.verdict, "SHIP READY");
    assert.equal(res.capped, false);
  });

  it("hard-caps verdict at BLOCKED (<= 69) on ANY single P0 finding even when raw sum is 85", () => {
    const scan = emptyScanReport({
      findings: {
        secrets_and_env: [
          { rule: "openai-key", severity: "P0", pillar: "security_data_reliability", location: "src/a.js:L1" },
        ],
      },
    });
    const res = scoreAudit(scan, { build: "pass", typecheck: "pass", test: "pass" });
    assert.equal(res.rawTotal, 85);
    assert.equal(res.totalScore, 69);
    assert.equal(res.capped, true);
    assert.equal(res.verdict, "BLOCKED");
    assert.ok(res.reasons.some((r) => /P0/i.test(r)));
  });

  it("hard-caps verdict at BLOCKED (<= 69) on any failing critical CI gate (build, typecheck, or test)", () => {
    for (const criticalGate of ["build", "typecheck", "test"]) {
      const res = scoreAudit(emptyScanReport(), {
        build: "pass",
        typecheck: "pass",
        test: "pass",
        [criticalGate]: { status: "fail", exitCode: 1 },
      });
      assert.equal(res.verdict, "BLOCKED", `failing ${criticalGate} must force BLOCKED`);
      assert.ok(res.totalScore <= 69, `failing ${criticalGate} must cap score <= 69 (got ${res.totalScore})`);
      assert.equal(res.capped, true);
    }
  });

  it("returns NEEDS FIXES when P0 === 0 and either P1 > 0, non-critical gate fails, or score < 85", () => {
    // Single P1 -> raw 95, still NEEDS FIXES
    const p1Res = scoreAudit(
      emptyScanReport({
        findings: {
          gate_bypasses: [
            { rule: "ts-ignore-nocheck", severity: "P1", pillar: "build_types_tests", location: "src/x.ts:L1" },
          ],
        },
      }),
      { build: "pass", typecheck: "pass", test: "pass" }
    );
    assert.equal(p1Res.totalScore, 95);
    assert.equal(p1Res.verdict, "NEEDS FIXES");

    // Non-critical lint gate failure -> NEEDS FIXES (not BLOCKED)
    const lintRes = scoreAudit(emptyScanReport(), {
      build: "pass",
      typecheck: "pass",
      test: "pass",
      lint: "fail",
    });
    assert.equal(lintRes.verdict, "NEEDS FIXES");
    assert.equal(lintRes.totalScore, 98);

    // Many P2 findings drop score < 85 -> NEEDS FIXES
    const manyP2 = Array.from({ length: 8 }, (_, idx) => ({
      rule: "todo-fixme-hack",
      severity: "P2",
      pillar: idx < 4 ? "copy_slop_brand" : "domain_excellence",
      location: `src/f${idx}.js:L1`,
    }));
    const lowScoreRes = scoreAudit(emptyScanReport({ findings: { placeholders_and_slop: manyP2 } }));
    assert.equal(lowScoreRes.totalScore, 84);
    assert.equal(lowScoreRes.verdict, "NEEDS FIXES");
  });

  it("caps P3 deductions at 3 per pillar and stays SHIP READY when score >= 85 with P0=0 and P1=0", () => {
    const tenP3 = Array.from({ length: 10 }, (_, idx) => ({
      rule: "css-important",
      severity: "P3",
      pillar: "domain_excellence",
      location: `src/styles.css:L${idx + 1}`,
    }));
    const res = scoreAudit(emptyScanReport({ findings: { ui_css_traps: tenP3 } }));
    assert.equal(res.pillars.domain_excellence.deductions, 3);
    assert.equal(res.totalScore, 97);
    assert.equal(res.verdict, "SHIP READY");
  });

  it("runs cleanly through bin/cli.mjs score with --fail-on-blocked and formats text/json/markdown", () => {
    const dir = createTempRepo("score-cli", {
      "scan-blocked.json": JSON.stringify(
        emptyScanReport({
          findings: {
            secrets_and_env: [{ rule: "openai-key", severity: "P0", pillar: "security_data_reliability", location: "a.js:L1" }],
          },
        })
      ),
      "gates.json": JSON.stringify({ build: "pass", typecheck: "pass", test: "pass" }),
    });

    try {
      const blockedRun = spawnSync(
        process.execPath,
        [CLI_PATH, "score", "--scan", path.join(dir, "scan-blocked.json"), "--gates", path.join(dir, "gates.json"), "--format", "json", "--fail-on-blocked"],
        { encoding: "utf8" }
      );
      assert.equal(blockedRun.status, 1);
      const parsed = JSON.parse(blockedRun.stdout);
      assert.equal(parsed.verdict, "BLOCKED");
      assert.equal(parsed.totalScore, 69);

      const md = formatScoreReport(parsed, "markdown");
      assert.match(md, /BLOCKED/);
      assert.match(md, /69\s*\/\s*100/);
      const txt = formatScoreReport(parsed, "text");
      assert.match(txt, /Verdict:\s*BLOCKED/i);
    } finally {
      removeTempDir(dir);
    }
  });

  it("supports triagedSafe by fingerprint or (rule && location) across json/text/markdown and flips BLOCKED -> SHIP READY", () => {
    const scanByFp = emptyScanReport({
      findings: {
        secrets_and_env: [
          {
            rule: "crypto-private-key-hex",
            severity: "P0",
            pillar: "security_data_reliability",
            location: "src/constants.ts:L4",
            fingerprint: "fp-const-12345678",
          },
        ],
      },
    });
    const baseGates = { build: "pass", typecheck: "pass", test: "pass" };

    const blocked = scoreAudit(scanByFp, baseGates);
    assert.equal(blocked.verdict, "BLOCKED");
    assert.equal(blocked.totalScore, 69);

    const triagedFpRes = scoreAudit(scanByFp, {
      ...baseGates,
      triagedSafe: [
        {
          fingerprint: "fp-const-12345678",
          reason: "Verified domain separator hash constant, not a signing key",
        },
      ],
    });
    assert.equal(triagedFpRes.verdict, "SHIP READY");
    assert.equal(triagedFpRes.totalScore, 100);
    assert.equal(triagedFpRes.rawTotal, 100);
    assert.equal(triagedFpRes.capped, false);
    assert.equal(triagedFpRes.severityCounts.P0, 0);
    assert.equal(triagedFpRes.triagedSafeCount, 1);
    assert.equal(triagedFpRes.triagedSafe.length, 1);
    assert.equal(triagedFpRes.triagedSafe[0].fingerprint, "fp-const-12345678");

    const jsonOut = JSON.parse(formatScoreReport(triagedFpRes, "json"));
    assert.equal(jsonOut.triagedSafeCount, 1);
    assert.equal(jsonOut.triagedSafe[0].rule, "crypto-private-key-hex");

    const textOut = formatScoreReport(triagedFpRes, "text");
    assert.match(textOut, /Triaged Safe:\s*1/);
    assert.match(textOut, /crypto-private-key-hex/);
    assert.match(textOut, /Verified domain separator hash constant/);

    const mdOut = formatScoreReport(triagedFpRes, "markdown");
    assert.match(mdOut, /\*\*Triaged Safe:\*\*\s*1/);
    assert.match(mdOut, /### Triaged Safe \(1\)/);
    assert.match(mdOut, /Verified domain separator hash constant/);

    // Match by exact (rule && location) when fingerprint is omitted
    const scanByRuleLoc = emptyScanReport({
      findings: {
        security_sinks: [
          {
            rule: "dynamic-code-eval",
            severity: "P0",
            pillar: "security_data_reliability",
            location: "src/sandbox.ts:L12",
          },
        ],
      },
    });
    const triagedRuleLocRes = scoreAudit(scanByRuleLoc, {
      ...baseGates,
      triagedSafe: [
        {
          rule: "dynamic-code-eval",
          location: "src/sandbox.ts:L12",
          reason: "Static allowlisted compile step inside isolated VM",
        },
      ],
    });
    assert.equal(triagedRuleLocRes.verdict, "SHIP READY");
    assert.equal(triagedRuleLocRes.totalScore, 100);
    assert.equal(triagedRuleLocRes.triagedSafeCount, 1);
    assert.equal(triagedRuleLocRes.triagedSafe[0].location, "src/sandbox.ts:L12");
  });

  it("enforces anti-gaming invariant: ignores triagedSafe entries with empty or < 8-char trimmed reason", () => {
    const scan = emptyScanReport({
      findings: {
        secrets_and_env: [
          {
            rule: "openrouter-api-key",
            severity: "P0",
            pillar: "security_data_reliability",
            location: "src/client.ts:L3",
            fingerprint: "fp-or-99887766",
          },
        ],
      },
    });

    for (const badReason of ["", "       ", "ok", "wontfix", "  1234567  "]) {
      const res = scoreAudit(scan, {
        build: "pass",
        typecheck: "pass",
        test: "pass",
        triagedSafe: [{ fingerprint: "fp-or-99887766", reason: badReason }],
      });
      assert.equal(res.verdict, "BLOCKED", `reason "${badReason}" must NOT bypass BLOCKED`);
      assert.equal(res.totalScore, 69);
      assert.equal(res.severityCounts.P0, 1);
      assert.equal(res.triagedSafeCount, 0);
      assert.deepEqual(res.triagedSafe, []);
    }

    // Exact 8-char trimmed reason threshold succeeds
    const validBoundary = scoreAudit(scan, {
      build: "pass",
      typecheck: "pass",
      test: "pass",
      triagedSafe: [{ fingerprint: "fp-or-99887766", reason: "  12345678  " }],
    });
    assert.equal(validBoundary.verdict, "SHIP READY");
    assert.equal(validBoundary.totalScore, 100);
    assert.equal(validBoundary.triagedSafeCount, 1);

    // Verify CLI --fail-on-blocked exit code respects anti-gaming guard
    const dir = createTempRepo("score-triage-cli", {
      "scan.json": JSON.stringify(scan),
      "gates-bad.json": JSON.stringify({
        build: "pass",
        typecheck: "pass",
        test: "pass",
        triagedSafe: [{ rule: "openrouter-api-key", location: "src/client.ts:L3", reason: "short" }],
      }),
      "gates-good.json": JSON.stringify({
        build: "pass",
        typecheck: "pass",
        test: "pass",
        triagedSafe: [{ rule: "openrouter-api-key", location: "src/client.ts:L3", reason: "Confirmed false lead in sandbox fixture" }],
      }),
    });

    try {
      const badCli = spawnSync(
        process.execPath,
        [CLI_PATH, "score", "--scan", path.join(dir, "scan.json"), "--gates", path.join(dir, "gates-bad.json"), "--format", "json", "--fail-on-blocked"],
        { encoding: "utf8" }
      );
      assert.equal(badCli.status, 1);
      assert.equal(JSON.parse(badCli.stdout).verdict, "BLOCKED");

      const goodCli = spawnSync(
        process.execPath,
        [CLI_PATH, "score", "--scan", path.join(dir, "scan.json"), "--gates", path.join(dir, "gates-good.json"), "--format", "json", "--fail-on-blocked"],
        { encoding: "utf8" }
      );
      assert.equal(goodCli.status, 0);
      const parsedGood = JSON.parse(goodCli.stdout);
      assert.equal(parsedGood.verdict, "SHIP READY");
      assert.equal(parsedGood.triagedSafeCount, 1);
    } finally {
      removeTempDir(dir);
    }
  });
});
