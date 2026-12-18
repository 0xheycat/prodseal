#!/usr/bin/env node
/**
 * ProdSeal Deterministic 5-Pillar Audit Rubric Scorer
 * Zero runtime dependencies. Computes non-overridable 0–100 score and release verdict.
 *
 * Pillars (100 points total):
 *   - build_types_tests (20)
 *   - architecture_dead_code (15)
 *   - copy_slop_brand (15)
 *   - security_data_reliability (25)
 *   - domain_excellence (25)
 *
 * Hard Verdict Invariants:
 *   - BLOCKED:     P0 > 0 OR any critical CI gate (build/typecheck/test) failed (score capped <= 69)
 *   - NEEDS FIXES: P0 === 0 AND (P1 > 0 OR score < 85 OR non-critical gate failed)
 *   - SHIP READY:  P0 === 0 AND P1 === 0 AND no failing gates AND score >= 85
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { BUCKETS, PILLARS, SEVERITIES, getRuleMeta } from "./rules-catalog.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SCORER_VERSION = readScorerVersion();

function readScorerVersion() {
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

const SEVERITY_PENALTY = Object.freeze({
  P0: 15,
  P1: 5,
  P2: 2,
  P3: 0.5,
});

const P3_PILLAR_CAP = 3;

const GATE_SPECS = Object.freeze({
  build: { pillar: "build_types_tests", penalty: 6, critical: true },
  typecheck: { pillar: "build_types_tests", penalty: 5, critical: true },
  test: { pillar: "build_types_tests", penalty: 5, critical: true },
  lint: { pillar: "build_types_tests", penalty: 2, critical: false },
  deps: { pillar: "security_data_reliability", penalty: 5, critical: false },
  runtime: { pillar: "domain_excellence", penalty: 5, critical: false },
});

function normalizeGateEntry(raw) {
  if (raw === null || raw === undefined) {
    return { status: "na", exitCode: null };
  }
  if (typeof raw === "string") {
    const s = raw.trim().toLowerCase();
    if (s === "pass" || s === "passed" || s === "ok" || s === "green") {
      return { status: "pass", exitCode: 0 };
    }
    if (s === "fail" || s === "failed" || s === "error" || s === "red") {
      return { status: "fail", exitCode: 1 };
    }
    return { status: "na", exitCode: null };
  }
  if (typeof raw === "boolean") {
    return { status: raw ? "pass" : "fail", exitCode: raw ? 0 : 1 };
  }
  if (typeof raw === "object") {
    const rawStatus = typeof raw.status === "string" ? raw.status.trim().toLowerCase() : "";
    const exitCode = typeof raw.exitCode === "number" ? raw.exitCode : null;
    if (rawStatus === "pass" || rawStatus === "passed" || rawStatus === "ok" || rawStatus === "green") {
      return { status: "pass", exitCode: exitCode ?? 0 };
    }
    if (rawStatus === "fail" || rawStatus === "failed" || rawStatus === "error" || rawStatus === "red") {
      return { status: "fail", exitCode: exitCode ?? 1 };
    }
    if (rawStatus === "na" || rawStatus === "n/a" || rawStatus === "skipped" || rawStatus === "not_run") {
      return { status: "na", exitCode };
    }
    if (exitCode !== null) {
      return { status: exitCode === 0 ? "pass" : "fail", exitCode };
    }
  }
  return { status: "na", exitCode: null };
}

function normalizeSeverity(sev, ruleId) {
  const s = typeof sev === "string" ? sev.trim().toUpperCase() : "";
  if (SEVERITIES.includes(s)) return s;
  return getRuleMeta(ruleId).severity;
}

function normalizePillar(pillar, ruleId) {
  const validIds = new Set(PILLARS.map((p) => p.id));
  if (typeof pillar === "string" && validIds.has(pillar)) return pillar;
  return getRuleMeta(ruleId).pillar;
}

function collectAllFindings(scanReport, extraFindings) {
  const items = [];

  if (scanReport && typeof scanReport === "object") {
    if (Array.isArray(scanReport.findings)) {
      for (const f of scanReport.findings) {
        if (!f || typeof f !== "object") continue;
        const rule = f.rule || f.id || "custom-finding";
        items.push({
          rule,
          severity: normalizeSeverity(f.severity, rule),
          pillar: normalizePillar(f.pillar, rule),
          bucket: f.bucket || getRuleMeta(rule).bucket,
          location: f.location || "",
          fingerprint: typeof f.fingerprint === "string" ? f.fingerprint : "",
        });
      }
    } else if (scanReport.findings && typeof scanReport.findings === "object") {
      for (const bucket of BUCKETS) {
        const list = scanReport.findings[bucket];
        if (!Array.isArray(list)) continue;
        for (const f of list) {
          if (!f || typeof f !== "object") continue;
          const rule = f.rule || f.id || "custom-finding";
          items.push({
            rule,
            severity: normalizeSeverity(f.severity, rule),
            pillar: normalizePillar(f.pillar, rule),
            bucket,
            location: f.location || "",
            fingerprint: typeof f.fingerprint === "string" ? f.fingerprint : "",
          });
        }
      }
    }
  }

  if (Array.isArray(extraFindings)) {
    for (const f of extraFindings) {
      if (!f || typeof f !== "object") continue;
      const rule = f.rule || f.id || "manual-finding";
      items.push({
        rule,
        severity: normalizeSeverity(f.severity, rule),
        pillar: normalizePillar(f.pillar, rule),
        bucket: f.bucket || getRuleMeta(rule).bucket,
        location: f.location || "",
        fingerprint: typeof f.fingerprint === "string" ? f.fingerprint : "",
      });
    }
  }

  return items;
}

export function scoreAudit(scanReport = {}, externalGates = {}) {
  const gateInput =
    externalGates && typeof externalGates === "object" && externalGates.gates && typeof externalGates.gates === "object"
      ? externalGates.gates
      : externalGates && typeof externalGates === "object"
        ? externalGates
        : {};

  const extraFindings =
    externalGates && typeof externalGates === "object" && Array.isArray(externalGates.extraFindings)
      ? externalGates.extraFindings
      : [];

  const rawTriaged =
    externalGates && typeof externalGates === "object" && Array.isArray(externalGates.triagedSafe)
      ? externalGates.triagedSafe
      : [];
  const validTriaged = [];
  for (const entry of rawTriaged) {
    if (!entry || typeof entry !== "object") continue;
    const reason = typeof entry.reason === "string" ? entry.reason.trim() : "";
    if (reason.length < 8) continue;
    const fingerprint = typeof entry.fingerprint === "string" ? entry.fingerprint.trim() : "";
    const rule = typeof entry.rule === "string" ? entry.rule.trim() : "";
    const location = typeof entry.location === "string" ? entry.location.trim() : "";
    if (!fingerprint && !(rule && location)) continue;
    validTriaged.push({ fingerprint, rule, location, reason });
  }

  const allFindings = collectAllFindings(scanReport, extraFindings);
  const activeFindings = [];
  const matchedTriagedList = [];

  for (const item of allFindings) {
    const matched = validTriaged.find((t) => {
      if (t.fingerprint) {
        return Boolean(item.fingerprint) && item.fingerprint === t.fingerprint && (!t.rule || item.rule === t.rule);
      }
      return Boolean(t.rule && t.location && item.rule === t.rule && item.location === t.location);
    });
    if (matched) {
      matchedTriagedList.push({
        rule: item.rule,
        severity: item.severity,
        pillar: item.pillar,
        location: item.location,
        fingerprint: item.fingerprint || "",
        reason: matched.reason,
      });
    } else {
      activeFindings.push(item);
    }
  }

  const severityCounts = { P0: 0, P1: 0, P2: 0, P3: 0 };
  const pillarState = {};
  for (const p of PILLARS) {
    pillarState[p.id] = {
      id: p.id,
      title: p.title,
      maxPoints: p.maxPoints,
      findingDeductions: 0,
      p3Deductions: 0,
      gateDeductions: 0,
      findingsCount: 0,
      score: p.maxPoints,
    };
  }

  for (const item of activeFindings) {
    severityCounts[item.severity] = (severityCounts[item.severity] || 0) + 1;
    const ps = pillarState[item.pillar];
    if (!ps) continue;
    ps.findingsCount += 1;
    if (item.severity === "P3") {
      ps.p3Deductions = Math.min(P3_PILLAR_CAP, ps.p3Deductions + SEVERITY_PENALTY.P3);
    } else {
      ps.findingDeductions += SEVERITY_PENALTY[item.severity] || 0;
    }
  }

  // Normalize external gates and apply penalties for failed gates
  const gates = {};
  const criticalRedGates = [];
  const nonCriticalRedGates = [];

  for (const [gateName, spec] of Object.entries(GATE_SPECS)) {
    const normalized = normalizeGateEntry(gateInput[gateName]);
    gates[gateName] = {
      ...normalized,
      critical: spec.critical,
      pillar: spec.pillar,
    };
    if (normalized.status === "fail") {
      pillarState[spec.pillar].gateDeductions += spec.penalty;
      if (spec.critical) criticalRedGates.push(gateName);
      else nonCriticalRedGates.push(gateName);
    }
  }

  // Compute pillar scores (floored at 0)
  const pillars = {};
  let rawTotal = 0;
  for (const p of PILLARS) {
    const ps = pillarState[p.id];
    const totalDeductions = ps.findingDeductions + ps.p3Deductions + ps.gateDeductions;
    const score = Math.max(0, Math.round((ps.maxPoints - totalDeductions) * 10) / 10);
    rawTotal += score;
    pillars[p.id] = {
      id: ps.id,
      title: ps.title,
      score,
      maxPoints: ps.maxPoints,
      deductions: Math.round(totalDeductions * 10) / 10,
      findingsCount: ps.findingsCount,
    };
  }
  rawTotal = Math.round(rawTotal * 10) / 10;

  // Hard Verdict Invariants
  const reasons = [];
  let verdict;
  let totalScore;
  let capped = false;

  if (severityCounts.P0 > 0 || criticalRedGates.length > 0) {
    verdict = "BLOCKED";
    if (severityCounts.P0 > 0) {
      reasons.push(`${severityCounts.P0} P0 release-blocking finding(s) detected`);
    }
    if (criticalRedGates.length > 0) {
      reasons.push(`Critical CI gate(s) failed: ${criticalRedGates.join(", ")}`);
    }
    if (rawTotal > 69) {
      totalScore = 69;
      capped = true;
    } else {
      totalScore = rawTotal;
    }
  } else if (
    severityCounts.P1 > 0 ||
    nonCriticalRedGates.length > 0 ||
    rawTotal < 85
  ) {
    verdict = "NEEDS FIXES";
    totalScore = rawTotal;
    if (severityCounts.P1 > 0) {
      reasons.push(`${severityCounts.P1} P1 high-severity finding(s) remain`);
    }
    if (nonCriticalRedGates.length > 0) {
      reasons.push(`Non-critical gate(s) failed: ${nonCriticalRedGates.join(", ")}`);
    }
    if (rawTotal < 85) {
      reasons.push(`Score ${rawTotal}/100 is below the 85 SHIP READY threshold`);
    }
  } else {
    verdict = "SHIP READY";
    totalScore = rawTotal;
    reasons.push("Zero P0/P1 findings, no failing gates, and score >= 85/100");
  }

  return {
    tool: "prodseal",
    version: SCORER_VERSION,
    totalScore,
    score: totalScore,
    rawTotal,
    maxScore: 100,
    capped,
    verdict,
    reasons,
    severityCounts,
    totalFindings: activeFindings.length,
    triagedSafe: matchedTriagedList,
    triagedSafeCount: matchedTriagedList.length,
    pillars,
    gates,
    gateSummary: {
      criticalFailed: criticalRedGates,
      nonCriticalFailed: nonCriticalRedGates,
    },
  };
}

export function formatScoreReport(result, format = "text") {
  const fmt = String(format || "text").toLowerCase();

  if (fmt === "json") {
    return `${JSON.stringify(result, null, 2)}\n`;
  }

  if (fmt === "markdown") {
    const lines = [
      `## ProdSeal Deterministic Audit Score`,
      "",
      `- **Verdict:** **${result.verdict}**`,
      `- **Total Score:** **${result.totalScore} / ${result.maxScore}**${result.capped ? ` _(capped from ${result.rawTotal} due to blocker)_` : ""}`,
      `- **Findings:** P0: ${result.severityCounts.P0} · P1: ${result.severityCounts.P1} · P2: ${result.severityCounts.P2} · P3: ${result.severityCounts.P3}`,
      ...(result.triagedSafeCount > 0 ? [`- **Triaged Safe:** ${result.triagedSafeCount}`] : []),
      "",
      "| Pillar | Score | Max | Findings |",
      "| :--- | ---: | ---: | ---: |",
    ];
    for (const p of PILLARS) {
      const row = result.pillars[p.id];
      lines.push(`| ${row.title} | ${row.score} | ${row.maxPoints} | ${row.findingsCount} |`);
    }
    if (result.reasons.length > 0) {
      lines.push("", "### Verdict Basis");
      for (const r of result.reasons) {
        lines.push(`- ${r}`);
      }
    }
    if (result.triagedSafeCount > 0 && Array.isArray(result.triagedSafe) && result.triagedSafe.length > 0) {
      lines.push("", `### Triaged Safe (${result.triagedSafeCount})`);
      for (const t of result.triagedSafe) {
        lines.push(`- \`${t.rule}\` (${t.severity}) \`${t.location || "(no location)"}\` — ${t.reason}`);
      }
    }
    return `${lines.join("\n")}\n`;
  }

  const lines = [
    `=== PRODSEAL DETERMINISTIC AUDIT SCORE (v${result.version}) ===`,
    `Verdict: ${result.verdict}`,
    `Total Score: ${result.totalScore} / ${result.maxScore}${result.capped ? ` (capped from ${result.rawTotal})` : ""}`,
    `Severity Counts: P0=${result.severityCounts.P0} P1=${result.severityCounts.P1} P2=${result.severityCounts.P2} P3=${result.severityCounts.P3}`,
    ...(result.triagedSafeCount > 0 ? [`Triaged Safe: ${result.triagedSafeCount}`] : []),
    "",
    "--- Pillars ---",
  ];
  for (const p of PILLARS) {
    const row = result.pillars[p.id];
    lines.push(
      `  ${row.id}: ${row.score}/${row.maxPoints} (deductions: -${row.deductions}, findings: ${row.findingsCount})`
    );
  }
  if (result.reasons.length > 0) {
    lines.push("", "--- Verdict Basis ---");
    for (const r of result.reasons) {
      lines.push(`  • ${r}`);
    }
  }
  if (result.triagedSafeCount > 0 && Array.isArray(result.triagedSafe) && result.triagedSafe.length > 0) {
    lines.push("", `--- Triaged Safe (${result.triagedSafeCount}) ---`);
    for (const t of result.triagedSafe) {
      lines.push(`  • [${t.severity}][${t.rule}] ${t.location || "(no location)"} — ${t.reason}`);
    }
  }
  return `${lines.join("\n")}\n`;
}

function printScoreHelp() {
  process.stdout.write(
    [
      `prodseal score (score-audit v${SCORER_VERSION})`,
      "",
      "Usage:",
      "  prodseal score --scan <scan.json> [--gates <gates.json>] [--format text|json|markdown]",
      "  node skills/prodseal/scripts/score-audit.mjs --scan <scan.json> [--gates <gates.json>]",
      "",
      "Options:",
      "  --scan <path>                  Path to preflight scan JSON report (or '-' for stdin)",
      "  --gates <path>                 Optional path to external CI gates JSON receipt",
      "  --format <text|json|markdown>  Output format (default: text)",
      "  --json                         Shorthand for --format json",
      "  --fail-on-blocked              Exit 1 if verdict is BLOCKED",
      "  -h, --help                     Show this help",
      "  -v, --version                  Show version",
      "",
    ].join("\n")
  );
}

function readFlagVal(argv, idx, flagName) {
  const val = argv[idx + 1];
  if (!val || (val.startsWith("-") && val !== "-")) {
    throw new Error(`Missing value for ${flagName}`);
  }
  return val;
}

function parseScoreArgs(argv) {
  const opts = {
    scanPath: null,
    gatesPath: null,
    format: "text",
    failOnBlocked: false,
    help: false,
    version: false,
  };
  const validFormats = new Set(["text", "json", "markdown"]);

  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (a === "-h" || a === "--help") {
      opts.help = true;
    } else if (a === "-v" || a === "--version") {
      opts.version = true;
    } else if (a === "--json") {
      opts.format = "json";
    } else if (a === "--fail-on-blocked") {
      opts.failOnBlocked = true;
    } else if (a === "--scan") {
      opts.scanPath = readFlagVal(argv, i, "--scan");
      i += 1;
    } else if (a.startsWith("--scan=")) {
      opts.scanPath = a.slice("--scan=".length);
    } else if (a === "--gates") {
      opts.gatesPath = readFlagVal(argv, i, "--gates");
      i += 1;
    } else if (a.startsWith("--gates=")) {
      opts.gatesPath = a.slice("--gates=".length);
    } else if (a === "--format") {
      const v = readFlagVal(argv, i, "--format").toLowerCase();
      if (!validFormats.has(v)) {
        throw new Error(`Invalid --format "${v}". Expected text, json, or markdown.`);
      }
      opts.format = v;
      i += 1;
    } else if (a.startsWith("--format=")) {
      const v = a.slice("--format=".length).toLowerCase();
      if (!validFormats.has(v)) {
        throw new Error(`Invalid --format "${v}". Expected text, json, or markdown.`);
      }
      opts.format = v;
    } else if (a.startsWith("-")) {
      throw new Error(`Unknown flag "${a}". Run with --help to see supported options.`);
    } else if (!opts.scanPath) {
      opts.scanPath = a;
    } else {
      throw new Error(`Unexpected positional argument "${a}".`);
    }
  }
  return opts;
}

function readJsonFileOrStdin(filePath, label) {
  if (filePath === "-") {
    const raw = fs.readFileSync(0, "utf8");
    return JSON.parse(raw);
  }
  const abs = path.resolve(filePath);
  if (!fs.existsSync(abs)) {
    throw new Error(`${label} file not found: ${filePath}`);
  }
  return JSON.parse(fs.readFileSync(abs, "utf8"));
}

export async function runScoreCli(argv = process.argv.slice(2)) {
  let opts;
  try {
    opts = parseScoreArgs(argv);
  } catch (err) {
    process.stderr.write(`Error: ${err.message}\n`);
    return 2;
  }

  if (opts.help) {
    printScoreHelp();
    return 0;
  }

  if (opts.version) {
    process.stdout.write(`prodseal v${SCORER_VERSION}\n`);
    return 0;
  }

  if (!opts.scanPath && !opts.gatesPath) {
    process.stderr.write("Error: Provide --scan <scan.json> (and optionally --gates <gates.json>).\n");
    return 2;
  }

  let scanReport = {};
  let externalGates = {};

  try {
    if (opts.scanPath) {
      scanReport = readJsonFileOrStdin(opts.scanPath, "Scan report");
    }
    if (opts.gatesPath) {
      externalGates = readJsonFileOrStdin(opts.gatesPath, "Gates receipt");
    }
  } catch (err) {
    process.stderr.write(`Error: ${err.message}\n`);
    return 2;
  }

  const result = scoreAudit(scanReport, externalGates);
  process.stdout.write(formatScoreReport(result, opts.format));

  if (opts.failOnBlocked && result.verdict === "BLOCKED") {
    return 1;
  }
  return 0;
}

const normalizeExecPath = (p) =>
  process.platform === "win32" ? path.resolve(p).toLowerCase() : path.resolve(p);

const isDirectExecution =
  process.argv[1] &&
  normalizeExecPath(process.argv[1]) === normalizeExecPath(fileURLToPath(import.meta.url));

if (isDirectExecution) {
  runScoreCli(process.argv.slice(2))
    .then((code) => {
      if (typeof code === "number" && code !== 0) {
        process.exitCode = code;
      }
    })
    .catch((err) => {
      process.stderr.write(`Fatal error: ${err && err.message ? err.message : String(err)}\n`);
      process.exitCode = 2;
    });
}
