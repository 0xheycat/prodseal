import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import {
  evaluateFailOn,
  formatReport,
  scanRepo,
} from "../skills/prodseal/scripts/preflight-scan.mjs";
import {
  buildSyntheticSecrets,
  createTempRepo,
  removeTempDir,
} from "./fixtures/fixture-factory.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, "..");
const CLI_PATH = path.join(REPO_ROOT, "bin", "cli.mjs");
const CLEAN_FIXTURE = path.join(__dirname, "fixtures", "clean");
const MONOREPO_FIXTURE = path.join(__dirname, "fixtures", "monorepo");

function runCli(args, cwd = REPO_ROOT) {
  return spawnSync(process.execPath, [CLI_PATH, ...args], {
    cwd,
    encoding: "utf8",
  });
}

describe("preflight-scan: pre-bucket secret redaction invariants", () => {
  it("never leaks raw secrets across text, json, markdown, or sarif for #6 exploit 1 and exploit 2", () => {
    const secrets = buildSyntheticSecrets();
    const todoWord = ["TO", "DO"].join("");
    const consoleCall = ["con", "sole.log"].join("");
    const dbUrl = secrets.dbUrl();

    const dir = createTempRepo("secret-redaction", {
      "src/leaks.js": [
        `${consoleCall}("key", "${secrets.openaiProj}"); // ${todoWord} remove before launch`,
        `export const databaseUrl = "${dbUrl}";`,
        `export const pat = "${secrets.githubPat}";`,
        `export const anthropic = "${secrets.anthropicKey}";`,
        `export const stripeWh = "${secrets.stripeWebhook}";`,
      ].join("\n"),
    });

    try {
      const report = scanRepo(dir);
      assert.ok(report.counts.secrets_and_env >= 5, "expected all 5 secret patterns to be detected");
      assert.ok(
        report.counts.placeholders_and_slop >= 2,
        "expected downstream slop bucket (console/todo/localhost) to also fire on the same lines"
      );

      const outputs = {
        text: formatReport(report, "text"),
        json: formatReport(report, "json"),
        markdown: formatReport(report, "markdown"),
        sarif: formatReport(report, "sarif"),
      };

      const rawSecrets = [
        secrets.openaiProj,
        secrets.dbPass,
        secrets.githubPat,
        secrets.anthropicKey,
        secrets.stripeWebhook,
      ];

      for (const [fmt, text] of Object.entries(outputs)) {
        for (const raw of rawSecrets) {
          assert.equal(
            text.includes(raw),
            false,
            `CRITICAL REDACTION BYPASS: raw secret leaked in "${fmt}" output`
          );
        }
      }

      // Verify CLI stdout also redacts cleanly
      const cliText = runCli(["scan", dir, "--format", "text"]);
      assert.equal(cliText.status, 0);
      for (const raw of rawSecrets) {
        assert.equal(cliText.stdout.includes(raw), false, "raw secret leaked on CLI stdout");
      }
    } finally {
      removeTempDir(dir);
    }
  });
});

describe("preflight-scan: .env.example and .gitignore edge cases", () => {
  it("flags live secrets inside .env.example while ignoring placeholder values", () => {
    const secrets = buildSyntheticSecrets();
    const dir = createTempRepo("env-example", {
      ".env.example": [
        "OPENAI_API_KEY=YOUR_API_KEY",
        "STRIPE_SECRET_KEY=<your-stripe-key>",
        "JWT_SECRET=changeme",
        "EMPTY_TOKEN=",
        "PLACEHOLDER_KEY=xxxxxxxxxxxxxxxxxxxx",
        `LIVE_ANTHROPIC_KEY=${secrets.anthropicKey}`,
        `LIVE_NPM_TOKEN=${secrets.npmToken}`,
      ].join("\n"),
    });

    try {
      const report = scanRepo(dir);
      assert.equal(report.counts.secrets_and_env, 2, "only the 2 real keys in .env.example should fire");
      const jsonOut = formatReport(report, "json");
      assert.equal(jsonOut.includes(secrets.anthropicKey), false, "real key in .env.example must be redacted");
      assert.equal(jsonOut.includes(secrets.npmToken), false, "real npm token in .env.example must be redacted");
    } finally {
      removeTempDir(dir);
    }
  });

  it("handles .gitignore substring, comment, and negation traps accurately", () => {
    // Substring & comment trap: .env.local + !.env.example + "# .env" MUST NOT ignore root .env
    const trapDir = createTempRepo("gitignore-trap", {
      ".gitignore": [
        "# .env",
        ".env.local",
        "!.env.example",
      ].join("\n"),
      ".env": "SECRET_VAL=live_local_value_1234567890",
      "apps/web/.env": "NESTED_SECRET=live_nested_value_123456",
      ".dev.vars": "CLOUDFLARE_TOKEN=live_dev_vars_123456",
    });

    // Explicit negation trap: .env ignored then re-included with !.env
    const negationDir = createTempRepo("gitignore-negation", {
      ".gitignore": [
        ".env",
        "!.env",
      ].join("\n"),
      ".env": "SECRET_VAL=re_included_value_123456",
    });

    // Properly ignored .env and .dev.vars
    const safeDir = createTempRepo("gitignore-safe", {
      ".gitignore": [
        ".env",
        ".env.*",
        "!.env.example",
        ".dev.vars",
      ].join("\n"),
      ".env": "SECRET_VAL=ignored_properly_123456",
      ".dev.vars": "CF_VAR=ignored_properly_123456",
      ".env.example": "SECRET_VAL=YOUR_SECRET_HERE",
    });

    try {
      const trapReport = scanRepo(trapDir);
      const trapLocs = trapReport.findings.secrets_and_env
        .filter((f) => f.rule === "env-not-gitignored")
        .map((f) => f.location);
      assert.ok(trapLocs.includes(".env:L1"), `expected root .env to be flagged, got ${trapLocs.join(", ")}`);
      assert.ok(trapLocs.includes("apps/web/.env:L1"), "expected nested apps/web/.env to be flagged");
      assert.ok(trapLocs.includes(".dev.vars:L1"), "expected .dev.vars to be flagged");

      const negReport = scanRepo(negationDir);
      const negLocs = negReport.findings.secrets_and_env
        .filter((f) => f.rule === "env-not-gitignored")
        .map((f) => f.location);
      assert.ok(negLocs.includes(".env:L1"), "negated !.env must still trigger env-not-gitignored");

      const safeReport = scanRepo(safeDir);
      assert.equal(safeReport.counts.secrets_and_env, 0, "properly gitignored env files should produce 0 hits");
    } finally {
      removeTempDir(trapDir);
      removeTempDir(negationDir);
      removeTempDir(safeDir);
    }
  });
});

describe("preflight-scan: clean & nested monorepo fixtures", () => {
  it("reports zero findings on clean fixture", () => {
    const report = scanRepo(CLEAN_FIXTURE);
    assert.equal(report.counts.totalFindings, 0);
    assert.ok(report.detectedStacks.some((s) => /Backend/i.test(s)));
  });

  it("discovers nested monorepo workspaces and routes to all 4 playbooks", () => {
    const report = scanRepo(MONOREPO_FIXTURE);
    assert.equal(report.counts.totalFindings, 0, "clean monorepo fixture must have 0 findings");
    assert.deepEqual(report.workspaces, ["apps/web", "crates/worker", "services/api"]);
    assert.deepEqual(report.recommendedPlaybooks, [
      "references/ai-agents-cli-native.md",
      "references/backend-data-commerce.md",
      "references/infra-ci-supply-chain.md",
      "references/ui-ux-and-web.md",
    ]);
  });
});

describe("preflight-scan: polyglot, infra, comment-aware catches & false positives", () => {
  it("detects GHA injection/unpinned actions, Dockerfile root/:latest, Terraform, Python, Go, SQL float currency, and comment-only catches", () => {
    const dir = createTempRepo("polyglot-infra", {
      ".github/workflows/deploy.yml": [
        "name: Deploy",
        "on: pull_request_target",
        "jobs:",
        "  run:",
        "    runs-on: ubuntu-latest",
        "    steps:",
        "      - uses: actions/checkout@v4",
        "      - run: echo ${{ github.event.issue.title }}",
      ].join("\n"),
      "Dockerfile": [
        "FROM node:latest",
        "WORKDIR /app",
        "CMD [\"node\", \"server.js\"]",
      ].join("\n"),
      "infra/main.tf": [
        "resource \"aws_security_group\" \"ssh\" {",
        "  ingress {",
        "    from_port   = 22",
        "    cidr_blocks = [\"0.0.0.0/0\"]",
        "  }",
        "}",
      ].join("\n"),
      "src/worker.py": [
        "import pickle",
        "import yaml",
        "def load_data(raw):",
        "    try:",
        "        return pickle.loads(raw), yaml.load(raw)",
        "    except Exception:",
        "        pass",
      ].join("\n"),
      "src/client.go": [
        "package main",
        "import (\"crypto/tls\"; \"net/http\")",
        "func fetch(u string) {",
        "  _ = &tls.Config{InsecureSkipVerify: true}",
        "  http.Get(u)",
        "}",
      ].join("\n"),
      "db/schema.sql": [
        "CREATE TABLE orders (",
        "  id SERIAL PRIMARY KEY,",
        "  total_price FLOAT NOT NULL",
        ");",
      ].join("\n"),
      "src/app.js": [
        "export function safeExample() {",
        "  const docString = \"catch (e) {} inside string should not trigger\";",
        "  return docString;",
        "}",
        "export function risky(fn) {",
        "  try { fn(); } catch (err) { /* noop */ }",
        "}",
      ].join("\n"),
    });

    try {
      const report = scanRepo(dir);
      const allRules = new Set(
        Object.values(report.findings)
          .flat()
          .map((f) => f.rule)
      );

      assert.ok(allRules.has("gha-script-injection"), "missing gha-script-injection");
      assert.ok(allRules.has("gha-unpinned-action"), "missing gha-unpinned-action");
      assert.ok(allRules.has("gha-pull-request-target"), "missing gha-pull-request-target");
      assert.ok(allRules.has("dockerfile-latest-tag"), "missing dockerfile-latest-tag");
      assert.ok(allRules.has("dockerfile-root-user"), "missing dockerfile-root-user");
      assert.ok(allRules.has("terraform-public-or-unencrypted"), "missing terraform-public-or-unencrypted");
      assert.ok(allRules.has("python-unsafe-deserialization"), "missing python-unsafe-deserialization");
      assert.ok(allRules.has("tls-verification-disabled"), "missing tls-verification-disabled");
      assert.ok(allRules.has("go-default-http-no-timeout"), "missing go-default-http-no-timeout");
      assert.ok(allRules.has("float-currency-column"), "missing float-currency-column");

      const emptyCatches = report.findings.gate_bypasses.filter((f) => f.rule === "swallowed-empty-catch");
      const catchLocations = emptyCatches.map((f) => f.location);
      assert.ok(catchLocations.includes("src/app.js:L6"), "comment-only catch block must be caught");
      assert.ok(!catchLocations.includes("src/app.js:L2"), "string literal catch (e) {} must NOT false-positive");
      assert.ok(catchLocations.some((l) => l.startsWith("src/worker.py:")), "Python except: pass must be caught");
    } finally {
      removeTempDir(dir);
    }
  });
});

describe("preflight-scan: --fail-on, SARIF 2.1.0, determinism, baseline & audited suppressions", () => {
  it("enforces --fail-on exit codes and emits valid SARIF 2.1.0", () => {
    const tsIgnoreComment = ["//", " @ts", "-ignore"].join("");
    const dir = createTempRepo("fail-on-sarif", {
      "src/mod.ts": [
        tsIgnoreComment,
        "export const n: number = 1;",
      ].join("\n"),
    });

    try {
      const report = scanRepo(dir);
      assert.equal(report.severityCounts.P0, 0);
      assert.equal(report.severityCounts.P1, 1);

      assert.equal(evaluateFailOn(report, "p0").shouldFail, false);
      assert.equal(evaluateFailOn(report, "p1").shouldFail, true);
      assert.equal(evaluateFailOn(report, "any").shouldFail, true);
      assert.equal(evaluateFailOn(report, "gate_bypasses").shouldFail, true);
      assert.equal(evaluateFailOn(report, "secrets_and_env").shouldFail, false);

      const passRun = runCli(["scan", dir, "--fail-on", "p0"]);
      assert.equal(passRun.status, 0);

      const failRun = runCli(["scan", dir, "--fail-on", "p1"]);
      assert.equal(failRun.status, 1);

      const badFlagRun = runCli(["scan", dir, "--fail-on", "invalid_bucket"]);
      assert.equal(badFlagRun.status, 2);

      const sarifRun = runCli(["scan", dir, "--format", "sarif"]);
      assert.equal(sarifRun.status, 0);
      const sarif = JSON.parse(sarifRun.stdout);
      assert.equal(sarif.$schema, "https://json.schemastore.org/sarif-2.1.0.json");
      assert.equal(sarif.version, "2.1.0");
      assert.ok(Array.isArray(sarif.runs) && sarif.runs.length === 1);
      assert.equal(sarif.runs[0].tool.driver.name, "prodseal");
      assert.ok(sarif.runs[0].results.length >= 1);
      assert.equal(sarif.runs[0].results[0].ruleId, "ts-ignore-or-nocheck");
      assert.ok(sarif.runs[0].results[0].partialFingerprints.primaryLocationLineHash);
    } finally {
      removeTempDir(dir);
    }
  });

  it("produces deterministic ordering, skips binary .ts files, and compares baselines by fingerprint", () => {
    const todoWord = ["TO", "DO"].join("");
    const dir = createTempRepo("baseline-det", {
      "src/b.js": `export const b = 1; // ${todoWord} item B\n`,
      "src/a.js": `export const a = 1; // ${todoWord} item A\n`,
      "media/clip.ts": Buffer.from([0x47, 0x40, 0x00, 0x10, 0x00, 0x00, 0x42]),
    });
    const baselinePath = path.join(dir, "saved-baseline.json");

    try {
      const r1 = scanRepo(dir, { saveBaseline: baselinePath });
      const r2 = scanRepo(dir);
      assert.deepEqual(r1.findings, r2.findings, "two identical scans must produce identical sorted findings");
      assert.deepEqual(
        r1.findings.placeholders_and_slop.map((f) => f.location),
        ["src/a.js:L1", "src/b.js:L1"],
        "findings must be lexicographically sorted"
      );
      assert.equal(r1.counts.totalFilesScanned, 2, "binary NUL-byte .ts video file must be skipped");

      // Resolve item A and add item C (same total count = 2, but fingerprint diff must show +1 / -1!)
      fs.writeFileSync(path.join(dir, "src/a.js"), "export const a = 1;\n", "utf8");
      fs.writeFileSync(path.join(dir, "src/c.js"), `export const c = 1; // ${todoWord} item C\n`, "utf8");

      const compared = scanRepo(dir, { compareBaseline: baselinePath });
      assert.equal(compared.baselineDelta.summary.added, 1);
      assert.equal(compared.baselineDelta.summary.resolved, 1);
      assert.equal(compared.baselineDelta.summary.unchanged, 1);

      const missingRun = runCli(["scan", dir, "--compare-baseline", path.join(dir, "missing.json")]);
      assert.equal(missingRun.status, 2, "missing baseline path must fail with exit code 2");
    } finally {
      removeTempDir(dir);
    }
  });

  it("supports audited prodseal-ignore-next-line suppression with mandatory reason", () => {
    const tsIgnoreComment = ["//", " @ts", "-ignore"].join("");
    const dir = createTempRepo("audited-suppression", {
      "src/suppressed.ts": [
        "// prodseal-ignore-next-line ts-ignore-or-nocheck -- third-party SDK lacks TS overloads",
        tsIgnoreComment,
        "export const ok = 1;",
        "// prodseal-ignore-next-line ts-ignore-or-nocheck",
        tsIgnoreComment,
        "export const missingReason = 2;",
      ].join("\n"),
    });

    try {
      const report = scanRepo(dir);
      assert.equal(report.suppressions.length, 1, "only directive with explicit -- reason should suppress");
      assert.equal(report.suppressions[0].rule, "ts-ignore-or-nocheck");
      assert.match(report.suppressions[0].reason, /third-party SDK/);
      assert.equal(report.counts.gate_bypasses, 1, "directive without reason must NOT suppress finding");

      const sarif = JSON.parse(formatReport(report, "sarif"));
      const inSourceSup = sarif.runs[0].results.find((r) => Array.isArray(r.suppressions));
      assert.ok(inSourceSup, "audited suppression must be transparently emitted in SARIF");
      assert.equal(inSourceSup.suppressions[0].kind, "inSource");
    } finally {
      removeTempDir(dir);
    }
  });
});

describe("preflight-scan: v1.1 domain analyzers & false-positive precision", () => {
  it("flags mutating lint scripts, Zod .partial() default-injection, unignored uploads/, and CSS overlay traps", () => {
    const dir = createTempRepo("v11-web-backend", {
      ".gitignore": "node_modules/\n",
      "package.json": JSON.stringify(
        {
          name: "v11-fixture",
          scripts: {
            lint: "eslint . --fix",
            "lint:fix": "eslint . --fix",
            "lint:check": "eslint . --max-warnings 0",
          },
        },
        null,
        2
      ),
      "src/schema.ts": [
        "import { z } from 'zod';",
        "export const MenuItemSchema = z.object({",
        "  name: z.string(),",
        "  discountPercent: z.number().default(0),",
        "});",
        "export const PatchMenuSchema = MenuItemSchema.partial();",
        "export const CleanPatchSchema = z.object({ name: z.string() }).partial();",
        "export const RefinedPatchSchema = z.object({ a: z.number() }).refine((v) => v.a > 0).partial();",
      ].join("\n"),
      "src/Sheet.tsx": [
        "export function Drawer() {",
        "  return (",
        "    <div className=\"data-[side=right]:w-3/4 sm:max-w-xl\">",
        "      <footer className=\"-mx-4 -mb-4 p-4\">Actions</footer>",
        "    </div>",
        "  );",
        "}",
      ].join("\n"),
      "apps/backend/uploads/dish.webp": "binary-image-bytes",
      "apps/web/uploads/.gitkeep": "",
    });

    try {
      const report = scanRepo(dir);
      const allRules = new Set(Object.values(report.findings).flat().map((f) => f.rule));
      assert.ok(allRules.has("mutating-lint-script"), "lint --fix must be flagged");
      const lintHits = report.findings.gate_bypasses.filter((f) => f.rule === "mutating-lint-script");
      assert.equal(lintHits.length, 1, "lint:fix must not be flagged");

      const zodHits = report.findings.architecture_hygiene.filter((f) => f.rule === "zod-partial-default-injection");
      assert.equal(zodHits.length, 2, "MenuItemSchema.partial() and .refine().partial() must fire, CleanPatchSchema must not");

      const uploadHits = report.findings.secrets_and_env.filter((f) => f.rule === "uploads-dir-not-gitignored");
      assert.equal(uploadHits.length, 1, "non-empty apps/backend/uploads must fire while .gitkeep-only apps/web/uploads must not");

      const cssOverlayHits = report.findings.ui_css_traps.filter((f) => f.rule === "css-specificity-overlay-trap");
      assert.equal(cssOverlayHits.length, 2, "Sheet data-[side=right]:w-3/4 + sm:max-w-xl and -mx-4 -mb-4 footer must fire");
    } finally {
      removeTempDir(dir);
    }
  });

  it("detects .NET/WPF native desktop projects, MessageBox.Show, tiny XAML FontSize, destructive checked boxes, StagingOrigin, and testInventory", () => {
    const dir = createTempRepo("v11-dotnet-inventory", {
      "windows/LJS.Setup/LJS.Setup.csproj": "<Project Sdk=\"Microsoft.NET.Sdk\"><PropertyGroup><UseWPF>true</UseWPF></PropertyGroup></Project>\n",
      "windows/LJS.Setup/App.cs": [
        "using System.Windows;",
        "public class App {",
        "  public void Run() { MessageBox.Show(\"Error\"); }",
        "  public string Origin = StagingOrigin;",
        "}",
      ].join("\n"),
      "windows/LJS.Setup/MainWindow.xaml": [
        "<Window>",
        "  <TextBlock FontSize=\"9\" Text=\"Footnote\" />",
        "  <CheckBox x:Name=\"RemoveLocalDataCheck\" IsChecked=\"True\" Content=\"Delete local data\" />",
        "  <CheckBox x:Name=\"KeepShortcutCheck\" IsChecked=\"True\" Content=\"Create shortcut\" />",
        "</Window>",
      ].join("\n"),
      "apps/backend/src/orders.spec.ts": "export const t1 = 1;\n",
      "apps/backend/src/orders.test.mjs": "export const t2 = 2;\n",
      "apps/web/src/cart.test.ts": "export const t3 = 3;\n",
      "windows/LJS.Tests/LicenseTests.cs": "public class LicenseTests {}\n",
      "scripts/test_sync.py": "def test_ok(): pass\n",
    });

    try {
      const report = scanRepo(dir);
      assert.ok(report.archetypes.includes("native-desktop-mobile"));
      assert.ok(report.recommendedPlaybooks.includes("references/ai-agents-cli-native.md"));
      assert.ok(report.detectedStacks.some((s) => /\.NET/i.test(s)));

      const allRules = new Set(Object.values(report.findings).flat().map((f) => f.rule));
      assert.ok(allRules.has("native-blocking-messagebox"));
      assert.ok(allRules.has("native-tiny-font-size"));
      assert.ok(allRules.has("native-destructive-default-checked"));
      assert.ok(allRules.has("hardcoded-staging-origin"));

      const destructiveHits = report.findings.security_sinks.filter((f) => f.rule === "native-destructive-default-checked");
      assert.equal(destructiveHits.length, 1, "only RemoveLocalDataCheck should fire, not KeepShortcutCheck");

      assert.equal(report.testInventory.totalTestFiles, 5);
      assert.equal(report.testInventory.byPattern["*.spec.ts"], 1);
      assert.equal(report.testInventory.byPattern["*.test.mjs"], 1);
      assert.equal(report.testInventory.byPattern["*.test.ts"], 1);
      assert.equal(report.testInventory.byPattern["*Test(s).cs"], 1);
      assert.equal(report.testInventory.byPattern.pytest, 1);
    } finally {
      removeTempDir(dir);
    }
  });

  it("ignores PEM validator regexes and synthetic test DB placeholders while still catching real PEM headers and real passwords", () => {
    const secrets = buildSyntheticSecrets();
    const pemStart = ["-----BEGIN", "PRIVATE", "KEY-----"].join(" ");
    const pemEnd = ["-----END", "PRIVATE", "KEY-----"].join(" ");
    const proto = ["postgres", "://"].join("");

    const dir = createTempRepo("v11-secret-triage", {
      "src/pem-validator.ts": [
        `export function isPem(v: string) { return /^${pemStart}[\\s\\S]+${pemEnd}$/.test(v); }`,
      ].join("\n"),
      "src/real-pem.ts": [
        `export const key = "${pemStart}\\nMIIEvQIBADANBgkqhkiG9w0BAQEFAASCBKcwggSjAgEAAoIBAQC";`,
      ].join("\n"),
      "src/orders.test.mjs": [
        `const safeTestDb = "${proto}user:pass@localhost:5432/test_db";`,
        `const realLeakedDb = "${secrets.dbUrl()}";`,
      ].join("\n"),
    });

    try {
      const report = scanRepo(dir);
      const secLocs = report.findings.secrets_and_env.map((f) => f.location);
      assert.equal(secLocs.includes("src/pem-validator.ts:L1"), false, "PEM validator regex must not false-positive");
      assert.equal(secLocs.includes("src/real-pem.ts:L1"), true, "real PEM key header must still be caught");
      assert.equal(secLocs.includes("src/orders.test.mjs:L1"), false, "placeholder test DB URL must not false-positive");
      assert.equal(secLocs.includes("src/orders.test.mjs:L2"), true, "real DB password in test file must still be caught");
      const jsonOut = formatReport(report, "json");
      assert.equal(jsonOut.includes(secrets.dbPass), false, "real password must be redacted");
    } finally {
      removeTempDir(dir);
    }
  });
});
