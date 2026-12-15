/**
 * ProdSeal Domain-Specific Static Analyzers
 * Zero runtime dependencies. Handles .NET/WPF/XAML, Zod v4 .partial(),
 * mutating lint scripts, unignored runtime uploads/, and monorepo test inventory.
 */

import fs from "node:fs";
import path from "node:path";

export const EXTRA_MANIFEST_PARENTS = Object.freeze([
  "desktop",
  "mobile",
  "windows",
  "native",
  "tools",
  "plugins",
  "extensions",
]);

function compareCodepoint(a, b) {
  return a < b ? -1 : a > b ? 1 : 0;
}

export function detectDotNetManifests(dir, relPrefix, addTag, workspaces) {
  let entries;
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch {
    return;
  }
  const csprojs = entries
    .filter((e) => e.isFile() && /\.csproj$/i.test(e.name))
    .map((e) => e.name)
    .sort(compareCodepoint);
  const slns = entries
    .filter((e) => e.isFile() && /\.sln$/i.test(e.name))
    .map((e) => e.name)
    .sort(compareCodepoint);

  if (csprojs.length === 0 && slns.length === 0) return;

  if (relPrefix && !workspaces.includes(relPrefix)) {
    workspaces.push(relPrefix);
  }

  let classified = false;
  for (const name of csprojs) {
    let text = "";
    try {
      text = fs.readFileSync(path.join(dir, name), "utf8");
    } catch {
      continue;
    }
    if (
      /<UseWPF>\s*true\s*<\/UseWPF>|<UseWindowsForms>\s*true\s*<\/UseWindowsForms>|<UseMaui>\s*true\s*<\/UseMaui>|<TargetFramework[^>]*>[^<]*-windows/i.test(
        text
      )
    ) {
      addTag("native-desktop-mobile", "references/ai-agents-cli-native.md", ".NET / Desktop Native");
      classified = true;
    } else if (/Sdk\s*=\s*["']Microsoft\.NET\.Sdk\.Web["']/i.test(text)) {
      addTag("backend-data", "references/backend-data-commerce.md", ".NET");
      classified = true;
    }
  }
  if (!classified) {
    addTag(null, null, ".NET");
  }
}

export function scanPackageJsonScripts(pkg, rawText, locFor, recordFn) {
  if (!pkg || !pkg.scripts || typeof pkg.scripts !== "object") return;
  const lines = String(rawText || "").split(/\r?\n/);

  for (const [key, cmd] of Object.entries(pkg.scripts)) {
    if (typeof cmd !== "string") continue;
    if (!/^lint(?::(?!fix\b).*)?$/i.test(key)) continue;
    if (!/(?:^|\s)(?:--fix|--write)(?:\s|$)/.test(cmd)) continue;

    let lineNum = 1;
    const escapedKey = key.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const keyRe = new RegExp(`"${escapedKey}"\\s*:`);
    for (let i = 0; i < lines.length; i += 1) {
      if (keyRe.test(lines[i])) {
        lineNum = i + 1;
        break;
      }
    }

    recordFn("gate_bypasses", {
      rule: "mutating-lint-script",
      location: `${locFor("package.json")}:L${lineNum}`,
      detail: `Script "${key}" runs with --fix/--write and mutates files instead of failing read-only`,
    });
  }
}

export function analyzeZodPartialDefaults(content, codeLines, rawLines, relPosix, parseSuppressionLine, recordFn) {
  if (!/\bz\s*\./.test(content) || !/(?:from\s+['"]zod['"]|require\s*\(\s*['"]zod['"]\s*\))/.test(content)) {
    return;
  }

  const riskySchemas = new Set();
  for (let i = 0; i < codeLines.length; i += 1) {
    const decl = /\bconst\s+([A-Za-z_$][A-Za-z0-9_$]*)\s*=\s*z\.object\s*\(/.exec(codeLines[i]);
    if (!decl) continue;
    const name = decl[1];
    let windowText = "";
    for (let j = i; j < Math.min(codeLines.length, i + 60); j += 1) {
      windowText += `${codeLines[j]}\n`;
      if (j > i && /^(?:export\s+)?(?:const|let|type|interface|function|class)\b/.test(codeLines[j].trim())) {
        break;
      }
      if (/;\s*$/.test(codeLines[j])) break;
    }
    if (/\.(?:default|refine|superRefine)\s*\(/.test(windowText)) {
      riskySchemas.add(name);
    }
  }

  for (let i = 0; i < codeLines.length; i += 1) {
    const line = codeLines[i];
    if (!/\.partial\s*\(/.test(line)) continue;

    let matched = false;
    for (const name of riskySchemas) {
      const refRe = new RegExp(`\\b${name}\\.partial\\s*\\(`);
      if (refRe.test(line)) {
        matched = true;
        break;
      }
    }
    if (!matched) {
      const chainWin = codeLines.slice(Math.max(0, i - 3), i + 1).join(" ");
      const partialIdx = chainWin.lastIndexOf(".partial");
      const tailStmt = partialIdx >= 0 ? (chainWin.slice(0, partialIdx).split(";").pop() || "") : "";
      if (/\.(?:default|refine|superRefine)\s*\(/.test(tailStmt)) {
        matched = true;
      }
    }

    if (matched) {
      const prevDir = i > 0 ? parseSuppressionLine(rawLines[i - 1]) : null;
      const supCtx = prevDir ? { directive: prevDir, directiveLine: i } : null;
      recordFn(
        "architecture_hygiene",
        {
          rule: "zod-partial-default-injection",
          location: `${relPosix}:L${i + 1}`,
          detail: "Zod .partial() on schema with .default() or .refine() injects defaults or throws on partial updates",
        },
        supCtx
      );
    }
  }
}

const DESTRUCTIVE_CHECKBOX_RE =
  /(?:Remove|Delete|Wipe|Purge|Reset|Erase|Destroy|Hapus)[A-Za-z0-9_ ]*(?:Data|Local|Db|Database|User|All|Cache|File)|(?:Data|Local|Db|Database|User|All|Cache|File)[A-Za-z0-9_ ]*(?:Remove|Delete|Wipe|Purge|Reset|Erase|Destroy|Hapus)/i;

export function analyzeXamlFile(rawLines, relPosix, parseSuppressionLine, recordFn) {
  let inCheckBox = false;
  let checkBoxStartLine = 1;
  let checkBoxBuf = "";

  for (let i = 0; i < rawLines.length; i += 1) {
    const line = rawLines[i];
    const prevDir = i > 0 ? parseSuppressionLine(rawLines[i - 1]) : null;
    const supCtx = prevDir ? { directive: prevDir, directiveLine: i } : null;

    if (/\bFontSize\s*=\s*["']([1-9](?:\.\d+)?)["']/.test(line)) {
      recordFn(
        "ui_css_traps",
        {
          rule: "native-tiny-font-size",
          location: `${relPosix}:L${i + 1}`,
          detail: line.trim().slice(0, 110),
        },
        supCtx
      );
    }

    if (!inCheckBox && /<CheckBox\b/i.test(line)) {
      inCheckBox = true;
      checkBoxStartLine = i + 1;
      checkBoxBuf = line;
    } else if (inCheckBox) {
      checkBoxBuf += ` ${line}`;
    }

    if (inCheckBox && />/.test(line)) {
      if (/\bIsChecked\s*=\s*["']True["']/i.test(checkBoxBuf) && DESTRUCTIVE_CHECKBOX_RE.test(checkBoxBuf)) {
        const tagPrevDir = checkBoxStartLine > 1 ? parseSuppressionLine(rawLines[checkBoxStartLine - 2]) : null;
        const tagSupCtx = tagPrevDir ? { directive: tagPrevDir, directiveLine: checkBoxStartLine - 1 } : null;
        recordFn(
          "security_sinks",
          {
            rule: "native-destructive-default-checked",
            location: `${relPosix}:L${checkBoxStartLine}`,
            detail: "Destructive data-removal CheckBox defaults to IsChecked=\"True\"",
          },
          tagSupCtx
        );
      }
      inCheckBox = false;
      checkBoxBuf = "";
    }
  }
}

const STAGING_ORIGIN_EXTS = new Set([
  ".cs", ".ts", ".tsx", ".js", ".jsx", ".mjs", ".cjs", ".py", ".go", ".rs", ".swift", ".kt", ".java",
]);

export function analyzeNativeCodeLine(ext, codeLine, noRegexLine, loc, supCtx, testOrCfg, recordFn) {
  if (testOrCfg) return;

  if (ext === ".cs" && /\bMessageBox\.Show\s*\(/.test(codeLine)) {
    recordFn(
      "placeholders_and_slop",
      {
        rule: "native-blocking-messagebox",
        location: loc,
        detail: codeLine.trim().slice(0, 110),
      },
      supCtx
    );
  }

  if (STAGING_ORIGIN_EXTS.has(ext)) {
    const hasStagingOriginFallback = /(?:\?\?|=|:)\s*StagingOrigin\b/.test(codeLine);
    const hasStagingUrl = /https?:\/\/(?:staging|stg)\.[a-z0-9.-]+/i.test(noRegexLine);
    const isConditionalOrConst =
      /\b(?:STAGING_|SANDBOX_|isStaging|isSandbox|environment\s*==|===|!==|\?)\b/.test(noRegexLine);

    if ((hasStagingOriginFallback || hasStagingUrl) && !isConditionalOrConst) {
      recordFn(
        "placeholders_and_slop",
        {
          rule: "hardcoded-staging-origin",
          location: loc,
          detail: "Staging origin defaulted or hardcoded in non-test source",
        },
        supCtx
      );
    }
  }
}

export function isUnignoredUploadsDir(dirPath, relPosix, dirGitRules, isPathIgnored) {
  if (path.basename(dirPath).toLowerCase() !== "uploads") return false;
  if (/(^|\/)(__tests__|tests?|fixtures?|mocks?)(\/|$)/i.test(relPosix)) return false;
  if (isPathIgnored(relPosix, true, dirGitRules)) return false;

  let entries;
  try {
    entries = fs.readdirSync(dirPath, { withFileTypes: true });
  } catch {
    return false;
  }
  const ignoredPlaceholders = new Set([".gitkeep", ".keep", "readme.md"]);
  for (const entry of entries) {
    if (entry.isFile() && !ignoredPlaceholders.has(entry.name.toLowerCase())) {
      return true;
    }
    if (entry.isDirectory()) {
      return true;
    }
  }
  return false;
}

const TEST_PATTERNS = [
  { label: "*.test.mjs", re: /\.test\.mjs$/i },
  { label: "*.test.ts", re: /\.test\.tsx?$/i },
  { label: "*.test.js", re: /\.test\.(?:jsx?|cjs)$/i },
  { label: "*.spec.ts", re: /\.spec\.tsx?$/i },
  { label: "*.spec.js", re: /\.spec\.(?:jsx?|mjs|cjs)$/i },
  { label: "*Test(s).cs", re: /Tests?\.cs$/i },
  { label: "pytest", re: /(?:^|\/)(?:test_[^/]+\.py|[^/]+_test\.py)$/i },
  { label: "go-test", re: /_test\.go$/i },
  { label: "rust-test", re: /_test\.rs$/i },
  { label: "jvm-php-ruby-test", re: /(?:Test\.(?:java|kt|php)|_spec\.rb)$/i },
];

export function createTestInventory() {
  return {
    totalTestFiles: 0,
    byPattern: {},
    byWorkspace: {},
  };
}

export function recordTestFile(inventory, relPosix, workspaces) {
  let matchedLabel = null;
  for (const spec of TEST_PATTERNS) {
    if (spec.re.test(relPosix)) {
      matchedLabel = spec.label;
      break;
    }
  }
  if (!matchedLabel) return;

  inventory.totalTestFiles += 1;
  inventory.byPattern[matchedLabel] = (inventory.byPattern[matchedLabel] || 0) + 1;

  let ws = "root";
  for (const w of workspaces) {
    if (relPosix.startsWith(`${w}/`)) {
      ws = w;
      break;
    }
  }
  inventory.byWorkspace[ws] = (inventory.byWorkspace[ws] || 0) + 1;
}

export function finalizeTestInventory(inventory) {
  const sortObj = (obj) =>
    Object.fromEntries(Object.entries(obj).sort((a, b) => compareCodepoint(a[0], b[0])));
  return {
    totalTestFiles: inventory.totalTestFiles,
    byPattern: sortObj(inventory.byPattern),
    byWorkspace: sortObj(inventory.byWorkspace),
  };
}
