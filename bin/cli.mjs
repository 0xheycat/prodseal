#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { runDomAuditCli } from "../src/dom-runner.mjs";
import { runDoctorCli, runInitCli, runUninstallCli, runUpdateCli } from "../src/installer.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PACKAGE_ROOT = path.resolve(__dirname, "..");

function readPackageVersion() {
  const pkgPath = path.join(PACKAGE_ROOT, "package.json");
  const pkg = JSON.parse(fs.readFileSync(pkgPath, "utf8"));
  return pkg.version || "1.2.0";
}

function printHelp(version) {
  process.stdout.write(
    [
      `prodseal v${version} — Zero-dependency codebase preflight & multi-agent production hardening`,
      "",
      "Usage:",
      "  prodseal <command> [options]",
      "",
      "Commands:",
      "  scan [dir]        Run deterministic preflight scan (secrets, gate bypasses, security sinks, slop, CSS traps)",
      "  score             Calculate deterministic 5-pillar production-readiness score and release verdict",
      "  dom-audit <url>   Run live headless DOM probe (--viewport mobile|tablet|laptop|desktop|both|all|WxH,...)",
      "  dom-probe <url>   Alias for dom-audit",
      "  init [dir]        Install ProdSeal skills, rule adapters, and optional marker blocks across 12 AI platforms",
      "  update [dir]      Refresh installed ProdSeal skills, rule adapters, and existing marker blocks",
      "  doctor [dir]      Verify installed ProdSeal skills, adapters, and marker blocks (--check-drift)",
      "  uninstall [dir]   Remove ProdSeal skills, rule adapters, and bounded marker blocks non-destructively",
      "",
      "Global options:",
      "  -h, --help        Show this help message (or run `prodseal <command> --help`)",
      "  -v, --version     Show ProdSeal version",
      "",
      "Examples:",
      "  npx prodseal scan .",
      "  npx prodseal scan . --format sarif --fail-on p0",
      "  npx prodseal init --target cursor,claude --with-instructions",
      "  npx prodseal update && npx prodseal doctor --check-drift",
      "  npx prodseal dom-audit https://example.com --viewport 375x812,1280x800 --format json",
      "",
    ].join("\n")
  );
}

async function delegateModuleCli(relScriptPath, exportName, subArgs) {
  const fullPath = path.join(PACKAGE_ROOT, relScriptPath);
  if (!fs.existsSync(fullPath)) {
    process.stderr.write(`Error: Engine module not found at ${relScriptPath}\n`);
    return 2;
  }
  const mod = await import(pathToFileURL(fullPath).href);
  const fn = mod[exportName];
  if (typeof fn !== "function") {
    process.stderr.write(`Error: Expected export "${exportName}" in ${relScriptPath}\n`);
    return 2;
  }
  const code = await fn(subArgs);
  return typeof code === "number" ? code : 0;
}

export async function runCli(argv = process.argv.slice(2)) {
  const version = readPackageVersion();
  const [command, ...rest] = argv;

  if (!command || command === "-h" || command === "--help" || command === "help") {
    printHelp(version);
    return 0;
  }

  if (command === "-v" || command === "--version" || command === "version") {
    process.stdout.write(`prodseal v${version}\n`);
    return 0;
  }

  if (command === "scan") {
    return delegateModuleCli(
      path.join("skills", "prodseal", "scripts", "preflight-scan.mjs"),
      "runScanCli",
      rest
    );
  }

  if (command === "score") {
    return delegateModuleCli(
      path.join("skills", "prodseal", "scripts", "score-audit.mjs"),
      "runScoreCli",
      rest
    );
  }

  if (command === "dom-audit" || command === "dom-probe") {
    return runDomAuditCli(rest);
  }

  if (command === "init") {
    return runInitCli(rest);
  }

  if (command === "update") {
    return runUpdateCli(rest);
  }

  if (command === "doctor") {
    return runDoctorCli(rest);
  }

  if (command === "uninstall") {
    return runUninstallCli(rest);
  }

  process.stderr.write(
    `Error: Unknown command "${command}". Run "prodseal --help" to see available commands.\n`
  );
  return 2;
}

function isMainModule() {
  if (!process.argv[1]) return false;
  try {
    return fs.realpathSync(process.argv[1]) === fs.realpathSync(fileURLToPath(import.meta.url));
  } catch (err) {
    if (err) {
      return path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));
    }
    return false;
  }
}

if (isMainModule()) {
  runCli(process.argv.slice(2))
    .then((exitCode) => {
      if (typeof exitCode === "number" && exitCode !== 0) {
        process.exitCode = exitCode;
      }
    })
    .catch((err) => {
      process.stderr.write(`Fatal error: ${err && err.message ? err.message : String(err)}\n`);
      process.exitCode = 1;
    });
}
