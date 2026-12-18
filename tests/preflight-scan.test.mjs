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
import { RULES_CATALOG, redactLineSecrets } from "../skills/prodseal/scripts/rules-catalog.mjs";
import {
  buildPublicCryptoTestFixtures,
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

describe("preflight-scan: v1.2 rules catalog, new secrets, FP immunity, polyglot sinks & multi-output CLI", () => {
  it("exposes exactly 96 unique rules in RULES_CATALOG", () => {
    assert.equal(RULES_CATALOG.length, 96);
    const ids = new Set(RULES_CATALOG.map((r) => r.id));
    assert.equal(ids.size, 96, "every rule ID in RULES_CATALOG must be unique");
  });

  it("detects all 7 new v1.2 secret patterns (prioritizing openrouter over openai) and redacts across all formats", () => {
    const secrets = buildSyntheticSecrets();
    const dir = createTempRepo("v12-new-secrets", {
      "src/telegram.ts": `export const bot = "${secrets.telegramBotToken}";\n`,
      "src/discord.ts": `export const hook = "${secrets.discordWebhookUrl}";\n`,
      "src/openrouter.ts": `export const orKey = "${secrets.openrouterKey}";\n`,
      "src/cloudflare.ts": `export const cfToken = "${secrets.cloudflareToken}";\n`,
      "src/digitalocean.ts": `export const doToken = "${secrets.digitaloceanToken}";\n`,
      "src/vault.ts": [
        `export const vaultTok = "${secrets.vaultToken}";`,
        `export const ageKey = "${secrets.ageSecretKey}";`,
      ].join("\n"),
      "src/signer.ts": `export const deployer_key = "${secrets.evmHexPrivateKey}";\n`,
    });

    try {
      const report = scanRepo(dir);
      const secFindings = report.findings.secrets_and_env;
      const firedRules = new Set(secFindings.map((f) => f.rule));

      for (const expectedRule of [
        "telegram-bot-token",
        "discord-webhook-url",
        "openrouter-api-key",
        "cloudflare-api-token",
        "digitalocean-access-token",
        "vault-or-age-secret-key",
        "crypto-private-key-hex",
      ]) {
        assert.ok(firedRules.has(expectedRule), `expected ${expectedRule} to fire`);
      }

      const openrouterFindings = secFindings.filter((f) => f.location.startsWith("src/openrouter.ts:"));
      assert.deepEqual(
        openrouterFindings.map((f) => f.rule),
        ["openrouter-api-key"],
        "sk-or-v1-* must trigger openrouter-api-key and NOT openai-api-key"
      );
      assert.equal(firedRules.has("openai-api-key"), false);

      const vaultAgeHits = secFindings.filter((f) => f.rule === "vault-or-age-secret-key");
      assert.equal(vaultAgeHits.length, 2, "both Vault token and age secret key should trigger vault-or-age-secret-key");

      const outputs = {
        text: formatReport(report, "text"),
        json: formatReport(report, "json"),
        markdown: formatReport(report, "markdown"),
        sarif: formatReport(report, "sarif"),
      };
      const rawSecrets = [
        secrets.telegramBotToken,
        secrets.telegramBotToken.split(":")[1],
        secrets.discordWebhookUrl,
        secrets.discordWebhookUrl.split("/").pop(),
        secrets.openrouterKey,
        secrets.cloudflareToken,
        secrets.digitaloceanToken,
        secrets.vaultToken,
        secrets.ageSecretKey,
        secrets.evmHexPrivateKey,
        secrets.evmHexPrivateKey.slice(2),
      ];

      for (const [fmt, text] of Object.entries(outputs)) {
        for (const raw of rawSecrets) {
          assert.equal(text.includes(raw), false, `raw secret leaked in ${fmt} output`);
        }
      }

      const cliOut = runCli(["scan", dir, "--format", "text"]);
      assert.equal(cliOut.status, 0);
      for (const raw of rawSecrets) {
        assert.equal(cliOut.stdout.includes(raw), false, "raw secret leaked on CLI stdout");
      }
    } finally {
      removeTempDir(dir);
    }
  });

  it("suppresses public crypto constants, txHash, regex validators, and synthetic test dummies while catching non-test dev keys and real test leaks", () => {
    const secrets = buildSyntheticSecrets();
    const pub = buildPublicCryptoTestFixtures();
    const pemStart = ["-----BEGIN", "PRIVATE", "KEY-----"].join(" ");
    const openAiPrefix = ["sk", "proj"].join("-");
    const ghPrefix = ["ghp", "abcdefghijklmnopqrstuvwxyz"].join("_");
    const tgPrefix = ["^\\d{8,10}:", "AA[A-Za-z0-9_-]{31,36}$"].join("");
    const dummyApiShort = ["sk", "supersecretvalue"].join("-");
    const dummyApiLong = ["sk", "supersecretvalue", "unit", "fixture"].join("-");
    const dummyAccess = ["secret", "access", "token", "value"].join("-");
    const leakedStripe = ["sk", "live", "99LiveStripeLeakKey123456"].join("_");
    const leakedAccess = ["Xk9#mP2q", "R7vL4wN8", "zB1cD6fG0hJ"].join("");

    const dir = createTempRepo("v12-fp-immunity", {
      "src/crypto-constants.ts": [
        `export const privateKey = "${pub.secp256k1P}";`,
        `export const signing_key = "${pub.secp256k1N}";`,
        `export const priv_key = "${pub.secp256k1Gx}";`,
        `export const deployer_key = "${pub.secp256k1Gy}";`,
        `export const impl_private_key = "${pub.eip1967ImplSlot}";`,
        `export const admin_private_key = "${pub.eip1967AdminSlot}";`,
        `export const txHash = "${pub.sampleTxHash}";`,
        `export const signedDigest = { tx_hash: true, private_key: "${pub.sampleTxHash}" };`,
      ].join("\n"),
      "src/validators.ts": [
        `export const isPem = (v: string) => /^${pemStart}[\\s\\S]+$/.test(v);`,
        `export const isOpenAi = new RegExp("^${openAiPrefix}-fakevalidatorpattern[0-9]{4,}$");`,
        `export const isGh = /^${ghPrefix}[0-9]+$/;`,
      ].join("\n"),
      "src/validators.py": [
        "import re",
        `TG_RE = re.compile(r"${tgPrefix}")`,
      ].join("\n"),
      "src/wallet.test.ts": [
        `const deployer_key = "${pub.hardhatDevKey0}";`,
        `const cfg1 = { apiKey: "${dummyApiShort}" };`,
        `const cfg2 = { apiKey: "${dummyApiLong}" };`,
        `const cfg3 = { accessToken: "${dummyAccess}" };`,
      ].join("\n"),
      "src/deploy.ts": `export const deployer_key = "${pub.hardhatDevKey0}";\n`,
      "src/leaks.test.ts": [
        `const leakedStripe = "${leakedStripe}";`,
        `const leakedOpenAi = "${secrets.openaiProj}";`,
        `const access_token = "${leakedAccess}";`,
      ].join("\n"),
    });

    try {
      const report = scanRepo(dir);
      const secFindings = report.findings.secrets_and_env;
      const cleanFiles = [
        "src/crypto-constants.ts",
        "src/validators.ts",
        "src/validators.py",
        "src/wallet.test.ts",
      ];
      for (const rel of cleanFiles) {
        assert.equal(
          secFindings.some((f) => f.location.startsWith(`${rel}:`)),
          false,
          `unexpected secret false-positive in ${rel}: ${JSON.stringify(secFindings.filter((f) => f.location.startsWith(`${rel}:`)))}`
        );
      }

      const deployHits = secFindings.filter((f) => f.location === "src/deploy.ts:L1");
      assert.equal(deployHits.length, 1);
      assert.equal(deployHits[0].rule, "crypto-private-key-hex");
      assert.equal(deployHits[0].severity, "P0");

      const testLeakHits = secFindings.filter((f) => f.location.startsWith("src/leaks.test.ts:"));
      assert.equal(testLeakHits.length, 3);
      assert.deepEqual(
        testLeakHits.map((f) => f.rule),
        ["stripe-secret-key", "openai-api-key", "hardcoded-secret-assignment"]
      );
      assert.ok(testLeakHits.every((f) => f.severity === "P0"));

      const jsonOut = formatReport(report, "json");
      for (const raw of [pub.hardhatDevKey0, leakedStripe, secrets.openaiProj, leakedAccess]) {
        assert.equal(jsonOut.includes(raw), false, "real key must be redacted in json output");
      }
    } finally {
      removeTempDir(dir);
    }
  });

  it("detects all 15 polyglot, ledger, frontend, and infra sinks in vulnerable code with zero hits on clean equivalents", () => {
    const corsHeader = ["Access", "Control", "Allow", "Origin"].join("-");
    const cspHeader = ["Content", "Security", "Policy"].join("-");
    const fixedTmpPath = ["/", "tmp/", "fixed-export.json"].join("");
    const scriptOpen = ["<scr", "ipt"].join("");
    const scriptClose = ["</scr", "ipt>"].join("");
    const unverifiedPipe = ["curl -fsSL https://example.com/install.sh", "|", "bash"].join(" ");

    const dir = createTempRepo("v12-15-sinks", {
      // Vulnerable fixtures
      "vuln/jwt-none.ts": 'export const dec = (t: string, k: string) => jwt.verify(t, k, { algorithms: ["none"] });\n',
      "vuln/jwt-mixed.ts": 'export const dec = (t: string, k: string) => jwt.verify(t, k, { algorithms: ["RS256", "HS256"] });\n',
      "vuln/jwt-py.py": 'decoded = jwt.decode(tok, options={"verify_signature": False})\n',
      "vuln/Deser.java": "public class Deser { Object read(InputStream in) throws Exception { return new ObjectInputStream(in).readObject(); } }\n",
      "vuln/Deser.cs": "public class Deser { object Read(Stream s) => new BinaryFormatter().Deserialize(s); }\n",
      "vuln/deser.php": "<?php\n$obj = unserialize($_POST['payload']);\n",
      "vuln/deser.rb": "def load_obj(raw)\n  Marshal.load(raw)\nend\n",
      "vuln/deser-node.js": 'import serialize from "node-serialize";\nexport const run = (raw) => serialize.unserialize(raw);\n',
      "vuln/xxe.py": "from lxml import etree\nparser = etree.XMLParser(resolve_entities=True)\n",
      "vuln/xxe.php": '<?php\n$xml = simplexml_load_string($raw, "SimpleXMLElement", LIBXML_NOENT);\n',
      "vuln/Xxe.cs": "public class Xxe { void Parse(XmlDocument doc) { doc.XmlResolver = new XmlUrlResolver(); } }\n",
      "vuln/Xxe.java": 'public class Xxe { void cfg(DocumentBuilderFactory dbf) throws Exception { dbf.setFeature("http://apache.org/xml/features/disallow-doctype-decl", false); } }\n',
      "vuln/ssti.py": "def view(name):\n    return render_template_string(name)\n",
      "vuln/ssti.js": "export const render = (req) => handlebars.compile(req.body.tpl)(req.body);\n",
      "vuln/nosql.js": [
        "export const findUser = (db, req) => db.users.findOne(req.query);",
        'export const findWhere = (db) => db.users.find({ $where: "this.active" });',
      ].join("\n"),
      "vuln/mass.rb": "def user_params\n  params.require(:user).permit!\nend\n",
      "vuln/mass.php": "<?php\nclass User { protected $guarded = []; }\n",
      "vuln/mass-prisma.ts": "export const createU = (prisma: any, req: any) => prisma.user.create({ data: req.body });\n",
      "vuln/mass-proto.js": "export const merge = (dst, req) => Object.setPrototypeOf(dst, req.body);\n",
      "vuln/auth.php": "<?php\nif ($token == $expected) { return true; }\n",
      "vuln/timing-eq.js": 'export const ok = (computedHmac, req) => computedHmac === req.headers["x-signature"];\n',
      "vuln/timing-unguarded.js": [
        'import crypto from "node:crypto";',
        "export function verify(a, b) {",
        "  return crypto.timingSafeEqual(a, b);",
        "}",
      ].join("\n"),
      "vuln/cors-reflect.js": `export const setCors = (req, res) => res.setHeader("${corsHeader}", req.headers.origin);\n`,
      "vuln/cors-opts.js": "export const opts = cors({\n  origin: true,\n  credentials: true,\n});\n",
      "vuln/frame.tsx": 'export function send(w: Window) { w.postMessage({ ok: true }, "*"); }\n',
      "vuln/csp.ts": `export const setCsp = (res: any) => res.setHeader("${cspHeader}", "default-src 'self'; script-src 'self' 'unsafe-eval'");\n`,
      "vuln/csp-wild.ts": `export const setWild = (res: any) => res.setHeader("${cspHeader}", "script-src *");\n`,
      "vuln/install.sh": `#!/usr/bin/env bash\n${unverifiedPipe}\n`,
      "vuln/tmp-write.js": `import fs from "node:fs";\nfs.writeFileSync("${fixedTmpPath}", "{}");\n`,
      "vuln/Vault.sol": [
        "// SPDX-License-Identifier: MIT",
        "pragma solidity ^0.8.20;",
        "contract Vault {",
        '  function swap(address owner) external {',
        '    require(tx.origin == owner, "forbidden");',
        "    uint256 amountOutMin = 0;",
        "    uint256 deadline = block.timestamp;",
        "  }",
        "}",
      ].join("\n"),
      "vuln/index.html": `${scriptOpen} src="https://cdn.example.net/widget.js">${scriptClose}\n`,

      // Clean equivalents
      "clean/jwt.ts": 'export const dec = (t: string, k: string) => jwt.verify(t, k, { algorithms: ["RS256"] });\n',
      "clean/jwt.py": 'decoded = jwt.decode(tok, key, algorithms=["RS256"], options={"verify_signature": True})\n',
      "clean/Deser.java": "public class Deser { Object read(String s) throws Exception { return mapper.readValue(s, Object.class); } }\n",
      "clean/Deser.cs": "public class Deser { object Read(string s) => JsonSerializer.Deserialize<UserDto>(s); }\n",
      "clean/deser.php": "<?php\n$obj = json_decode($_POST['payload'], true);\n",
      "clean/deser.rb": "def load_obj(raw)\n  JSON.parse(raw)\nend\n",
      "clean/deser-node.js": "export const run = (raw) => JSON.parse(raw);\n",
      "clean/xxe.py": "from lxml import etree\nparser = etree.XMLParser(resolve_entities=False)\n",
      "clean/xxe.php": '<?php\n$xml = simplexml_load_string($raw, "SimpleXMLElement", LIBXML_NONET);\n',
      "clean/Xxe.cs": "public class Xxe { void Parse(XmlDocument doc) { doc.XmlResolver = null; } }\n",
      "clean/Xxe.java": 'public class Xxe { void cfg(DocumentBuilderFactory dbf) throws Exception { dbf.setFeature("http://apache.org/xml/features/disallow-doctype-decl", true); } }\n',
      "clean/ssti.py": 'def view(name):\n    return render_template("profile.html", user=name)\n',
      "clean/ssti.js": "export const render = (req) => handlebars.compile(STATIC_TEMPLATE)(req.body);\n",
      "clean/nosql.js": "export const findUser = (db, req) => db.users.findOne({ email: String(req.query.email) });\n",
      "clean/mass.rb": "def user_params\n  params.require(:user).permit(:name, :email)\nend\n",
      "clean/mass.php": "<?php\nclass User { protected $fillable = ['name', 'email']; }\n",
      "clean/mass-prisma.ts": "export const createU = (prisma: any, dto: any) => prisma.user.create({ data: { name: dto.name } });\n",
      "clean/mass-proto.js": 'export const merge = (dst) => Object.assign(dst, { role: "member" });\n',
      "clean/auth.php": "<?php\nif (hash_equals($expected, $token)) { return true; }\n",
      "clean/timing.js": [
        'import crypto from "node:crypto";',
        "export function verify(a, b) {",
        "  if (a.byteLength !== b.byteLength) return false;",
        "  return crypto.timingSafeEqual(a, b);",
        "}",
      ].join("\n"),
      "clean/cors.js": 'export const opts = cors({ origin: ["https://app.example.com"], credentials: true });\n',
      "clean/frame.tsx": 'export function send(w: Window) { w.postMessage({ ok: true }, "https://app.example.com"); }\n',
      "clean/csp.ts": `export const setCsp = (res: any) => res.setHeader("${cspHeader}", "default-src 'self'; script-src 'self' 'nonce-abc123'");\n`,
      "clean/install.sh": "#!/usr/bin/env bash\ncurl -fsSL https://example.com/install.sh -o install.sh && sha256sum -c install.sh.sha256\n",
      "clean/tmp-write.js": 'import fs from "node:fs";\nimport os from "node:os";\nimport path from "node:path";\nfs.writeFileSync(path.join(os.tmpdir(), "export.json"), "{}");\n',
      "clean/Vault.sol": [
        "// SPDX-License-Identifier: MIT",
        "pragma solidity ^0.8.20;",
        "contract Vault {",
        '  function swap(address owner, uint256 minOut, uint256 userExpiry) external {',
        '    require(msg.sender == owner, "forbidden");',
        "    uint256 amountOutMin = minOut;",
        "    uint256 deadline = userExpiry;",
        "  }",
        "}",
      ].join("\n"),
      "clean/index.html": [
        `${scriptOpen} src="https://cdn.example.net/widget.js" integrity="sha384-abc123" crossorigin="anonymous">${scriptClose}`,
        `${scriptOpen} src="/assets/app.js">${scriptClose}`,
      ].join("\n"),
    });

    try {
      const report = scanRepo(dir);
      const allFindings = Object.values(report.findings).flat();

      const cleanFindings = allFindings.filter((f) => f.location.startsWith("clean/"));
      assert.deepEqual(cleanFindings, [], `expected 0 findings in clean/ equivalents, got: ${JSON.stringify(cleanFindings)}`);

      const vulnByRule = new Map();
      for (const f of allFindings) {
        if (!vulnByRule.has(f.rule)) vulnByRule.set(f.rule, []);
        vulnByRule.get(f.rule).push(f.location);
      }

      const expected15 = [
        "jwt-weak-or-unverified",
        "polyglot-unsafe-deserialization",
        "xxe-external-entities-enabled",
        "ssti-dynamic-template-compile",
        "nosql-operator-or-where-injection",
        "mass-assignment-or-proto-pollution",
        "php-loose-security-comparison",
        "timing-unsafe-secret-comparison",
        "cors-credentials-origin-reflection",
        "postmessage-wildcard-target",
        "csp-unsafe-eval-or-wildcard-script",
        "unverified-remote-pipe-exec",
        "predictable-temp-file-path",
        "ledger-or-contract-safety-trap",
        "external-script-missing-sri",
      ];
      for (const ruleId of expected15) {
        assert.ok(vulnByRule.has(ruleId), `expected ${ruleId} to fire on vuln/ fixtures`);
      }

      assert.equal(vulnByRule.get("jwt-weak-or-unverified").length, 3, "expected alg none, RS256+HS256, and verify_signature=False");
      assert.equal(vulnByRule.get("polyglot-unsafe-deserialization").length, 5, "expected Java, C#, PHP, Ruby, and Node.js deserializers");
      assert.equal(vulnByRule.get("xxe-external-entities-enabled").length, 4, "expected Python, PHP, C#, and Java XXE sinks");
      assert.equal(vulnByRule.get("ssti-dynamic-template-compile").length, 2, "expected Python and JS SSTI sinks");
      assert.equal(vulnByRule.get("nosql-operator-or-where-injection").length, 2, "expected req.query and $where sinks");
      assert.equal(vulnByRule.get("mass-assignment-or-proto-pollution").length, 4, "expected Rails, Laravel, Prisma, and setPrototypeOf");
      assert.equal(vulnByRule.get("timing-unsafe-secret-comparison").length, 2, "expected both === and unguarded timingSafeEqual");
      assert.equal(vulnByRule.get("cors-credentials-origin-reflection").length, 2, "expected header reflection and origin:true+credentials:true");
      assert.equal(vulnByRule.get("csp-unsafe-eval-or-wildcard-script").length, 2, "expected unsafe-eval and script-src *");
      assert.equal(vulnByRule.get("ledger-or-contract-safety-trap").length, 3, "expected tx.origin, amountOutMin=0, and block.timestamp deadline");
    } finally {
      removeTempDir(dir);
    }
  });

  it("writes SARIF, Markdown, and JSON output files in a single scan pass on both clean (exit 0) and failing P0 (exit 1) repos", () => {
    const secrets = buildSyntheticSecrets();
    const outTmp = createTempRepo("v12-multi-out", {});
    const p0Dir = createTempRepo("v12-multi-out-p0", {
      "src/secret.ts": `export const token = "${secrets.cloudflareToken}";\n`,
    });

    try {
      // 1. Clean repo pass
      const cleanSarif = path.join(outTmp, "clean", "out.sarif");
      const cleanMd = path.join(outTmp, "clean", "out.md");
      const cleanJson = path.join(outTmp, "clean", "out.json");
      const cleanRes = runCli([
        "scan", CLEAN_FIXTURE,
        "--format", "json",
        "--sarif-out", cleanSarif,
        "--markdown-out", cleanMd,
        "--json-out", cleanJson,
      ]);
      assert.equal(cleanRes.status, 0, cleanRes.stderr);
      assert.equal(fs.existsSync(cleanSarif), true);
      assert.equal(fs.existsSync(cleanMd), true);
      assert.equal(fs.existsSync(cleanJson), true);

      const cleanStdout = JSON.parse(cleanRes.stdout);
      const cleanJsonFile = JSON.parse(fs.readFileSync(cleanJson, "utf8"));
      const cleanSarifFile = JSON.parse(fs.readFileSync(cleanSarif, "utf8"));
      const cleanMdFile = fs.readFileSync(cleanMd, "utf8");

      assert.equal(cleanStdout.counts.totalFindings, 0);
      assert.deepEqual(cleanJsonFile, cleanStdout);
      assert.equal(cleanSarifFile.version, "2.1.0");
      assert.equal(cleanSarifFile.runs[0].results.length, 0);
      assert.match(cleanMdFile, /Total findings:\*\* 0/);

      // 2. Failing P0 repo pass (--fail-on p0 -> exit 1 while still writing all 3 outputs)
      const failSarif = path.join(outTmp, "fail", "out.sarif");
      const failMd = path.join(outTmp, "fail", "out.md");
      const failJson = path.join(outTmp, "fail", "out.json");
      const failRes = runCli([
        "scan", p0Dir,
        "--format", "json",
        "--fail-on", "p0",
        "--sarif-out", failSarif,
        "--markdown-out", failMd,
        "--json-out", failJson,
      ]);
      assert.equal(failRes.status, 1);
      assert.equal(fs.existsSync(failSarif), true);
      assert.equal(fs.existsSync(failMd), true);
      assert.equal(fs.existsSync(failJson), true);

      const failStdout = JSON.parse(failRes.stdout);
      const failJsonFile = JSON.parse(fs.readFileSync(failJson, "utf8"));
      const failSarifFile = JSON.parse(fs.readFileSync(failSarif, "utf8"));
      const failMdFile = fs.readFileSync(failMd, "utf8");

      assert.equal(failStdout.severityCounts.P0, 1);
      assert.deepEqual(failJsonFile, failStdout);
      assert.equal(failSarifFile.runs[0].results.length, 1);
      assert.equal(failSarifFile.runs[0].results[0].ruleId, "cloudflare-api-token");
      assert.equal(failSarifFile.runs[0].results[0].level, "error");
      assert.match(failMdFile, /cloudflare-api-token/);
      for (const content of [failRes.stdout, fs.readFileSync(failJson, "utf8"), fs.readFileSync(failSarif, "utf8"), failMdFile]) {
        assert.equal(content.includes(secrets.cloudflareToken), false, "raw secret must be redacted in single-pass outputs");
      }
    } finally {
      removeTempDir(outTmp);
      removeTempDir(p0Dir);
    }
  });

  it("discovers web3-ledger archetype and recommends security-chains-and-ledger-invariants playbook", () => {
    const evmDir = createTempRepo("v12-stack-evm", {
      "foundry.toml": "[profile.default]\nsrc = 'src'\n",
      "src/Vault.sol": "// SPDX-License-Identifier: MIT\npragma solidity ^0.8.20;\ncontract Vault {}\n",
    });
    const moveDir = createTempRepo("v12-stack-move", {
      "Move.toml": '[package]\nname = "vault"\n',
      "sources/vault.move": "module vault::pool {}\n",
    });
    const jsWeb3Dir = createTempRepo("v12-stack-js-web3", {
      "package.json": JSON.stringify({
        name: "web3-client",
        dependencies: { viem: "^2.0.0", ethers: "^6.0.0", "@solana/web3.js": "^1.95.0" },
      }),
    });

    try {
      for (const [label, dir] of [["Foundry/Solidity", evmDir], ["Move", moveDir], ["JS Web3", jsWeb3Dir]]) {
        const report = scanRepo(dir);
        assert.ok(report.archetypes.includes("web3-ledger"), `${label} must detect web3-ledger archetype`);
        assert.ok(report.detectedStacks.includes("Web3 / Ledger"), `${label} must detect Web3 / Ledger stack`);
        assert.ok(
          report.recommendedPlaybooks.includes("references/security-chains-and-ledger-invariants.md"),
          `${label} must recommend security-chains-and-ledger-invariants.md`
        );
      }

      // Baseline monorepo fixture must still route strictly to the 4 baseline playbooks
      const monoReport = scanRepo(MONOREPO_FIXTURE);
      assert.deepEqual(monoReport.recommendedPlaybooks, [
        "references/ai-agents-cli-native.md",
        "references/backend-data-commerce.md",
        "references/infra-ci-supply-chain.md",
        "references/ui-ux-and-web.md",
      ]);
    } finally {
      removeTempDir(evmDir);
      removeTempDir(moveDir);
      removeTempDir(jsWeb3Dir);
    }
  });

  it("blocks redaction bypasses with trailing regex calls, -example-/-dummy- live tokens, comment-word hex suppression, and 20x \\a ReDoS", () => {
    const secrets = buildSyntheticSecrets();
    const akiaLive = ["AKIA", "9X7K2M4N", "8P3Q6R5T"].join("");
    const pemRsaStart = ["-----BEGIN", "RSA", "PRIVATE", "KEY-----"].join(" ");
    const projExample = ["sk", "proj", "9xKp2mN4q", "example", "W1zA3bC5dE8fG0hJ2"].join("-");
    const cfDummy = ["cfut", ["A9kL3mP7", "dummy", "Q4rS7tU1vW3xY6zB8cD2eF5gH"].join("-")].join("_");
    const dbUrl = secrets.dbUrl();
    const redosTail = `/${"\\a".repeat(20)}b`;

    const regexBypassLines = [
      `const orKey = "${secrets.openrouterKey}".replace(/\\s+/g, "");`,
      `const awsKey = "${akiaLive}".replace(/\\s+/g, "");`,
      `const db = "${dbUrl}".replace(/\\s+/g, "");`,
      `const pem = "${pemRsaStart}\\n" + raw.replace(/\\s+/g, "");`,
    ];
    for (const line of regexBypassLines) {
      const unitRes = redactLineSecrets(line);
      assert.equal(unitRes.hasSecret, true, `expected secret detection on: ${line}`);
    }

    const redosLine = `const k = "${secrets.openaiProj}"; const r = ${redosTail}`;
    const redosUnitStart = performance.now();
    const redosUnit = redactLineSecrets(redosLine);
    const redosUnitMs = performance.now() - redosUnitStart;
    assert.ok(redosUnitMs < 500, `20x \\a redactLineSecrets took ${redosUnitMs.toFixed(1)}ms (>= 500ms)`);
    assert.equal(redosUnit.hasSecret, true);
    assert.ok(redosUnit.matchedRules.includes("openai-api-key"));
    assert.equal(redosUnit.redactedLine.includes(secrets.openaiProj), false);

    const testExampleUnit = redactLineSecrets(`const k = "${projExample}";`, { isTestFile: true });
    assert.equal(testExampleUnit.hasSecret, true);
    assert.equal(testExampleUnit.redactedLine.includes(projExample), false);

    const dir = createTempRepo("v12-wave4a-redaction-redos", {
      "src/regex-bypass.ts": `${regexBypassLines.join("\n")}\n`,
      "src/live-example-dummy.ts": [
        `export const projTok = "${projExample}";`,
        `export const cfTok = "${cfDummy}";`,
      ].join("\n"),
      "src/priv-comment.ts": `const private_key = "${secrets.evmHexPrivateKey}"; // remove before commit\n`,
      "src/redos-repro.ts": `${redosLine}\n`,
    });

    try {
      const scanStart = performance.now();
      const report = scanRepo(dir);
      const scanMs = performance.now() - scanStart;
      assert.ok(scanMs < 500, `20x \\a scanRepo took ${scanMs.toFixed(1)}ms (>= 500ms)`);

      const secFindings = report.findings.secrets_and_env;
      const byFile = (prefix) => secFindings.filter((f) => f.location.startsWith(prefix)).map((f) => f.rule);

      assert.deepEqual(byFile("src/regex-bypass.ts:"), [
        "openrouter-api-key",
        "aws-access-key-id",
        "db-url-embedded-credentials",
        "private-key-pem",
      ]);
      assert.deepEqual(byFile("src/live-example-dummy.ts:"), [
        "openai-api-key",
        "cloudflare-api-token",
      ]);
      assert.deepEqual(byFile("src/priv-comment.ts:"), ["crypto-private-key-hex"]);
      assert.deepEqual(byFile("src/redos-repro.ts:"), ["openai-api-key"]);

      const rawSecrets = [
        secrets.openrouterKey,
        akiaLive,
        secrets.dbPass,
        pemRsaStart,
        projExample,
        cfDummy,
        secrets.evmHexPrivateKey,
        secrets.evmHexPrivateKey.slice(2),
        secrets.openaiProj,
      ];
      for (const fmt of ["text", "json", "markdown", "sarif"]) {
        const rendered = formatReport(report, fmt);
        for (const raw of rawSecrets) {
          assert.equal(rendered.includes(raw), false, `raw secret leaked in ${fmt} output`);
        }
      }
    } finally {
      removeTempDir(dir);
    }
  });

  it("maintains zero false positives across Wave 4A polyglot, framework, CSP, JSX SRI, and TSX state cases", () => {
    const cspHeader = ["Content", "Security", "Policy"].join("-");
    const scriptOpen = ["<scr", "ipt"].join("");

    const dir = createTempRepo("v12-wave4a-polyglot-fp", {
      "src/deser-safe.php": '<?php\n$obj = unserialize($_POST["data"], ["allowed_classes" => false]);\n',
      "src/policy.ts": "export const run = (policy: { permit?: () => void }) => policy.permit!();\n",
      "src/flask-static.py": [
        "from flask import render_template_string",
        "def page(name):",
        '    return render_template_string("<h1>Hello {{ name }}</h1>", name=name)',
      ].join("\n"),
      "src/token-count.php": "<?php\nif ($tokenCount == 0) { return false; }\n",
      "src/digest-timing.ts": [
        'import { createHash, timingSafeEqual } from "node:crypto";',
        'export const eq = (a: string, b: string) => timingSafeEqual(createHash("sha256").update(a).digest(), createHash("sha256").update(b).digest());',
      ].join("\n"),
      "src/worker.ts": 'export const sendGlob = (w: Worker) => w.postMessage(["glob", "*", "end"]);\n',
      "src/csp-header.ts": `export const setCsp = (res: any) => res.setHeader("${cspHeader}", ["script-src 'self'", "img-src 'self' *"].join("; "));\n`,
      "src/CdnScript.tsx": `export const CdnScript = () => (${scriptOpen} src="https://cdn.example.net/lib.js" onLoad={() => {}} integrity="sha384-abc" />);\n`,
      "src/SwapForm.tsx": "export const initialSwapState = { amountOutMin: 0 };\n",
    });

    try {
      const report = scanRepo(dir);
      const allFindings = Object.values(report.findings).flat();
      assert.deepEqual(
        allFindings,
        [],
        `expected 0 findings across clean polyglot fixtures, got: ${JSON.stringify(allFindings)}`
      );
      assert.equal(report.counts.totalFindings, 0);
    } finally {
      removeTempDir(dir);
    }
  });
});
