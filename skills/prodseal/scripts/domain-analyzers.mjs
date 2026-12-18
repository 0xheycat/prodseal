/**
 * ProdSeal Domain-Specific Static Analyzers
 * Zero runtime dependencies. Handles .NET/WPF/XAML, Zod v4 .partial(),
 * mutating lint scripts, unignored runtime uploads/, and monorepo test inventory.
 */

import fs from "node:fs";
import path from "node:path";
import { HASH_COMMENT_EXTS, JS_LIKE_EXTS } from "./rules-catalog.mjs";

export const EXTRA_MANIFEST_PARENTS = Object.freeze([
  "desktop",
  "mobile",
  "windows",
  "native",
  "tools",
  "plugins",
  "extensions",
  "contracts",
  "programs",
  "chains",
]);

function compareCodepoint(a, b) {
  return a < b ? -1 : a > b ? 1 : 0;
}

const WEB3_NPM_DEP_RE =
  /^(?:viem|ethers|wagmi|@wagmi\/|@solana\/web3\.js|@coral-xyz\/anchor|@cosmjs\/|@mysten\/sui|@aptos-labs\/|web3)$/;
const AUTH_NPM_DEP_RE =
  /^(?:jsonwebtoken|jose|next-auth|@auth\/|passport|lucia|better-auth|@clerk\/|@auth0\/|express-jwt|oauth|openid-client|supertokens-node|@supabase\/auth)/;
const WEB3_TEXT_DEP_RE =
  /\b(?:alloy-(?:primitives|provider|signer|sol-types|contract|rpc|network|consensus|core|chains|dyn-abi|json-abi|rlp|transport|pubsub|eips|genesis)|solana-program|anchor-lang|cosmwasm-std|sui-sdk|aptos-sdk|web3|eth-account|solders|solana|anchorpy|vyper|go-ethereum)\b/i;
const WEB3_ALLOY_DECL_RE =
  /(?:^\s*alloy\s*=|^\s*"alloy"\s*:|\[dependencies\.alloy\]|alloy-rs\/alloy)/m;
const AUTH_TEXT_DEP_RE =
  /\b(?:pyjwt|python-jose|authlib|django-allauth|oauthlib|jsonwebtoken|golang-jwt|jwt-go|oauth2|devise|omniauth|tymon\/jwt-auth|laravel\/sanctum|laravel\/passport)\b/i;

export function detectWeb3OrAuthFromNpm(deps, addTag) {
  let hasAuth = false;
  for (const dep of deps) {
    if (WEB3_NPM_DEP_RE.test(dep)) {
      addTag("web3-ledger", "references/security-chains-and-ledger-invariants.md", "Web3 / Ledger");
    }
    if (AUTH_NPM_DEP_RE.test(dep)) {
      hasAuth = true;
    }
  }
  return hasAuth;
}

export function detectWeb3OrAuthFromText(text, addTag) {
  if (!text) return false;
  if (WEB3_TEXT_DEP_RE.test(text) || WEB3_ALLOY_DECL_RE.test(text)) {
    addTag("web3-ledger", "references/security-chains-and-ledger-invariants.md", "Web3 / Ledger");
  }
  return AUTH_TEXT_DEP_RE.test(text);
}

export function detectExtraManifestStacks(dir, existsIn, anyExists, addTag) {
  let hasAuth = false;

  if (
    existsIn("AndroidManifest.xml") ||
    existsIn("app/src/main/AndroidManifest.xml") ||
    existsIn("src/main/AndroidManifest.xml")
  ) {
    addTag("native-desktop-mobile", "references/ai-agents-cli-native.md", "Android / Kotlin");
  }
  for (const gradleName of ["build.gradle", "build.gradle.kts"]) {
    if (!existsIn(gradleName)) continue;
    let gradleText = "";
    try {
      gradleText = fs.readFileSync(path.join(dir, gradleName), "utf8");
    } catch {
      continue;
    }
    if (/com\.android\.(?:application|library)/i.test(gradleText)) {
      addTag("native-desktop-mobile", "references/ai-agents-cli-native.md", "Android / Kotlin");
    }
  }

  if (existsIn("Info.plist") || existsIn("Package.swift")) {
    addTag("native-desktop-mobile", "references/ai-agents-cli-native.md", "Swift / Apple");
  }

  let hasHardhatConfig = false;
  try {
    const dirEntries = fs.readdirSync(dir, { withFileTypes: true });
    hasHardhatConfig = dirEntries.some(
      (e) => e.isFile() && /^hardhat\.config\.(?:[cm]?[jt]s)$/i.test(e.name)
    );
  } catch {
    hasHardhatConfig = false;
  }

  if (
    hasHardhatConfig ||
    anyExists(["foundry.toml", "Anchor.toml", "Move.toml", "truffle-config.js", "truffle-config.mjs"])
  ) {
    addTag("web3-ledger", "references/security-chains-and-ledger-invariants.md", "Web3 / Ledger");
  }

  for (const manifestName of ["Cargo.toml", "go.mod", "Gemfile", "composer.json"]) {
    if (!existsIn(manifestName)) continue;
    let raw = "";
    try {
      raw = fs.readFileSync(path.join(dir, manifestName), "utf8");
    } catch {
      continue;
    }
    if (detectWeb3OrAuthFromText(raw, addTag)) hasAuth = true;
  }

  return hasAuth;
}

export function detectStacksFromScannedFile(fileName, ext, addTag) {
  if (fileName === "AndroidManifest.xml") {
    addTag("native-desktop-mobile", "references/ai-agents-cli-native.md", "Android / Kotlin");
  } else if (fileName === "Info.plist") {
    addTag("native-desktop-mobile", "references/ai-agents-cli-native.md", "Swift / Apple");
  } else if (ext === ".sol" || ext === ".move" || ext === ".vy") {
    addTag("web3-ledger", "references/security-chains-and-ledger-invariants.md", "Web3 / Ledger");
  }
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
    if ((rawLines[i]?.length ?? 0) > 1500) continue;
    const decl = /\bconst\s+([A-Za-z_$][A-Za-z0-9_$]*)\s*=\s*z\.object\s*\(/.exec(codeLines[i]);
    if (!decl) continue;
    const name = decl[1];
    let windowText = "";
    for (let j = i; j < Math.min(codeLines.length, i + 60); j += 1) {
      if ((rawLines[j]?.length ?? 0) > 1500) break;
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
    if ((rawLines[i]?.length ?? 0) > 1500) continue;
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
      const winLines = [];
      for (let k = Math.max(0, i - 3); k <= i; k += 1) {
        if ((rawLines[k]?.length ?? 0) <= 1500) winLines.push(codeLines[k]);
      }
      const chainWin = winLines.join(" ");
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
    if (line.length > 1500) {
      inCheckBox = false;
      checkBoxBuf = "";
      continue;
    }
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

function supCtxAt(rawLines, idx, parseSuppressionLine) {
  const prevDir = idx > 0 ? parseSuppressionLine(rawLines[idx - 1]) : null;
  return prevDir ? { directive: prevDir, directiveLine: idx } : null;
}

const JWT_VERIFY_FALSE_RE = /\bverify_signature['"]?\s*[:=]\s*false\b/i;
const JWT_ALGORITHMS_START_RE = /['"]?algorithms['"]?\s*[:=]\s*\[/;
const JWT_NONE_ALG_RE = /['"]none['"]/i;
const JWT_ASYM_ALG_RE = /\b(?:RS|ES|PS)(?:256|384|512)\b|\bEdDSA\b/;
const JWT_SYM_ALG_RE = /\bHS(?:256|384|512)\b/;

const CORS_HEADER_REFLECT_RE =
  /Access-Control-Allow-Origin['"`\s,:=)]+(?:req\.headers\.origin|req\.headers\[['"]origin['"]\]|request\.headers\.get\s*\(\s*['"]origin['"]\s*\)|req\.get\s*\(\s*['"]origin['"]\s*\))/i;
const CORS_ORIGIN_TRUE_RE = /\borigin\s*:\s*true\b/;
const CORS_CREDENTIALS_TRUE_RE = /\bcredentials\s*:\s*true\b/;

const PRISMA_MUTATE_START_RE = /\.(?:create|update|createMany|updateMany)\s*\(\s*\{/;
const PRISMA_DATA_REQ_BODY_RE = /\bdata\s*:\s*req\.body\b(?!\.)/;

const SCRIPT_TAG_START_RE = /<script(?=\s|>|$)/i;
const CDN_SCRIPT_SRC_RE =
  /\bsrc\s*=\s*(?:\{\s*)?(['"`])https:\/\/(?:cdn\.|unpkg\.com|jsdelivr\.net|cdnjs\.cloudflare\.com)[^'"`\s>]+/i;
const CSP_HEADER_RE = /Content-Security-Policy/i;
const CSP_DIRECTIVE_SPLIT_RE =
  /(?=[\s"'`,;](?:default-src|script-src(?:-elem|-attr)?|style-src(?:-elem|-attr)?|img-src|connect-src|font-src|object-src|media-src|frame-src|frame-ancestors|base-uri|form-action|worker-src|child-src|manifest-src|upgrade-insecure-requests|block-all-mixed-content|report-uri|report-to|defaultSrc|scriptSrc|styleSrc|imgSrc|connectSrc|fontSrc|objectSrc|mediaSrc|frameSrc|frameAncestors|baseUri|formAction|workerSrc|childSrc)\b)/i;
const CSP_SCRIPT_DIR_RE = /^(?:script-src(?:-elem|-attr)?|scriptSrc)\b/i;
const CSP_EVAL_SANITIZE_RE =
  /(?:\.replace(?:All)?\s*\(\s*['"`]'unsafe-eval'['"`]|(?:===?|!==?)\s*['"`]'unsafe-eval'['"`]|\.(?:includes|indexOf)\s*\(\s*['"`]'unsafe-eval'['"`])/gi;

const XXE_JAVA_FLAG_RE = /disallow-doctype-decl['"]?\s*(?:,|:|=)\s*false\b/i;
const MONGO_WHERE_KEY_RE = /(?:^|[{\s,])(?:['"]\$where['"]|\$where)\s*:/;
const NO_MONGO_WHERE_EXTS = new Set([".php", ".ps1", ".sh", ".bash", ".zsh"]);
const PHP_META_SNAKE_SUFFIX_RE =
  /_(?:count|length|len|size|algo|algorithm|type|mode|enabled|active|required|exists|expired|age|ttl|timeout|min|max|format|name|id|prefix)(?:_[a-z0-9]+)*$/i;
const PHP_META_CAMEL_SUFFIX_RE =
  /[a-z0-9](?:Count|Length|Len|Size|Algo|Algorithm|Type|Mode|Enabled|Active|Required|Exists|Expired|Age|Ttl|Timeout|Min|Max|Format|Name|Id|Prefix)(?:[A-Z0-9_]|$)/;
const PHP_SEC_VAR_PART =
  "\\$(?:[A-Za-z0-9_]*_)?(?:token|hash|password|passwd|otp|signature|secret|hmac|api_?key|csrf)[A-Za-z0-9_]*";
const PHP_LOOSE_CMP_RE = new RegExp(
  `(${PHP_SEC_VAR_PART})\\s*(?<![=!])(?:==|!=)(?!=)|(?<![=!])(?:==|!=)(?!=)\\s*(${PHP_SEC_VAR_PART})`,
  "gi"
);

function isPhpMetaVar(varName) {
  return PHP_META_SNAKE_SUFFIX_RE.test(varName) || PHP_META_CAMEL_SUFFIX_RE.test(varName);
}
const REMOTE_PIPE_EXEC_RE =
  /\b(?:curl|wget)\b[^\n|]*\|\s*(?:sudo\s+)?(?:(?:\/usr)?\/(?:local\/)?bin\/)?(?:ba|z|da|k)?sh\b/;
const TEMP_WRITE_CALL_RE =
  /\b(?:writeFileSync|writeFile|createWriteStream|open|OpenFile|Create)\s*\(/;
const TEMP_FIXED_TMP_RE =
  /\b(?:writeFileSync|writeFile|createWriteStream|open|os\.OpenFile|os\.Create)\s*\(\s*(['"`])\/tmp\/[A-Za-z0-9._/-]+\1/;
const LEDGER_EXTS = new Set([
  ".sol", ".vy", ".move", ".rs", ".ts", ".js", ".mjs", ".cjs", ".py", ".go",
]);
const TX_ORIGIN_CMP_RE = /\btx\.origin\s*[!=]=|[!=]=\s*tx\.origin\b/;
const LEDGER_ZERO_SLIPPAGE_OR_DEADLINE_RE =
  /\b(?:amountOutMin|minAmountOut|min_amount_out|minimum_amount_out)(?:\s*:\s*[A-Za-z0-9_<>\[\]]+\s*=|\s*(?::=|=|:)(?!=))\s*0n?\b|\bdeadline(?:\s*:\s*[A-Za-z0-9_<>\[\]]+\s*=|\s*(?::=|=|:)(?!=))\s*block\.timestamp\b/;

function skipQuoted(text, start) {
  const q = text[start];
  let i = start + 1;
  while (i < text.length && text[i] !== q) {
    if (text[i] === "\\" && i + 1 < text.length) i += 2;
    else if (text[i] === "\n" && q !== "`") break;
    else i += 1;
  }
  return i < text.length && text[i] === q ? i + 1 : i;
}

function blankCommentsKeepStrings(text, opts) {
  const { slash = false, block = false, hash = false, dash = false, html = false, strings = true, backtick = true } = opts;
  const chunks = [];
  let copyFrom = 0;
  for (let i = 0; i < text.length; ) {
    const ch = text[i];
    if (strings && (ch === '"' || ch === "'" || (backtick && ch === "`"))) {
      i = skipQuoted(text, i);
    } else if ((slash && ch === "/" && text[i + 1] === "/") || (hash && ch === "#") || (dash && ch === "-" && text[i + 1] === "-")) {
      chunks.push(text.slice(copyFrom, i));
      const nl = text.indexOf("\n", i + 1);
      const end = nl === -1 ? text.length : nl;
      chunks.push(" ".repeat(end - i));
      i = copyFrom = end;
    } else if (block && ch === "/" && text[i + 1] === "*") {
      chunks.push(text.slice(copyFrom, i));
      const close = text.indexOf("*/", i + 2);
      const end = close === -1 ? text.length : close + 2;
      chunks.push(text.slice(i, end).replace(/[^\n]/g, " "));
      i = copyFrom = end;
    } else if (html && ch === "<" && text.startsWith("<!--", i)) {
      chunks.push(text.slice(copyFrom, i));
      const close = text.indexOf("-->", i + 4);
      const end = close === -1 ? text.length : close + 3;
      chunks.push(text.slice(i, end).replace(/[^\n]/g, " "));
      i = copyFrom = end;
    } else {
      i += 1;
    }
  }
  if (copyFrom === 0) return text;
  chunks.push(text.slice(copyFrom));
  return chunks.join("");
}

function buildCleanNoRegexLines(ext, isDockerfile, isGha, codeLines, noRegexLines) {
  if (HASH_COMMENT_EXTS.has(ext) || isDockerfile || isGha) return codeLines;
  const joined = noRegexLines.join("\n");
  if (JS_LIKE_EXTS.has(ext) || ext === ".jsonc") {
    return blankCommentsKeepStrings(joined, {
      slash: true,
      block: true,
      hash: ext === ".php",
      html: ext === ".vue" || ext === ".svelte" || ext === ".astro",
    }).split("\n");
  }
  if (ext === ".html" || ext === ".xml" || ext === ".xaml" || ext === ".plist" || ext === ".csproj") {
    return blankCommentsKeepStrings(joined, { html: true, strings: false }).split("\n");
  }
  if (ext === ".sql") {
    return blankCommentsKeepStrings(joined, { dash: true, block: true, backtick: false }).split("\n");
  }
  return noRegexLines;
}

function extractCallArgs(lines, startLineIdx, rawLines, openParenIdx, options = {}) {
  const { maxLookahead = 5, allowTripleQuotes = false } = options;
  let joined = lines[startLineIdx].slice(openParenIdx + 1);
  for (let j = startLineIdx + 1; j < Math.min(lines.length, startLineIdx + 1 + maxLookahead); j += 1) {
    if ((rawLines[j]?.length ?? 0) > 1500) break;
    joined += `\n${lines[j]}`;
  }
  const args = [];
  let argStart = 0;
  let depth = 1;
  for (let k = 0; k < joined.length && depth > 0; ) {
    const ch = joined[k];
    if (allowTripleQuotes && (joined.startsWith('"""', k) || joined.startsWith("'''", k))) {
      const triple = joined.slice(k, k + 3);
      k += 3;
      while (k < joined.length && !joined.startsWith(triple, k)) k += joined[k] === "\\" && k + 1 < joined.length ? 2 : 1;
      if (joined.startsWith(triple, k)) k += 3;
      continue;
    }
    if (ch === '"' || ch === "'" || ch === "`") { k = skipQuoted(joined, k); continue; }
    if (ch === "(" || ch === "[" || ch === "{") depth += 1;
    else if (ch === ")" || ch === "]" || ch === "}") {
      if (--depth === 0) { args.push(joined.slice(argStart, k)); return { closed: true, args }; }
    } else if (ch === "," && depth === 1) {
      args.push(joined.slice(argStart, k));
      argStart = k + 1;
    }
    k += 1;
  }
  args.push(joined.slice(argStart));
  return { closed: false, args };
}

function sameObjectBetween(codeLines, i, j, startRe, endRe) {
  if (i === j) {
    const line = codeLines[i];
    const a = line.search(startRe);
    const b = line.search(endRe);
    if (a < 0 || b < 0) return false;
    const between = line.slice(Math.min(a, b), Math.max(a, b));
    return !between.includes("{") && !between.includes("}");
  }
  const firstIdx = Math.min(i, j);
  const secondIdx = Math.max(i, j);
  const firstOff = codeLines[firstIdx].search(i < j ? startRe : endRe);
  const secondOff = codeLines[secondIdx].search(i < j ? endRe : startRe);
  if (firstOff < 0 || secondOff < 0) return false;
  const between = [codeLines[firstIdx].slice(firstOff), ...codeLines.slice(firstIdx + 1, secondIdx), codeLines[secondIdx].slice(0, secondOff)].join("\n");
  return !between.includes("{") && !between.includes("}");
}

const IMMEDIATE_DIGEST_RE = /\.digest\s*\(\s*\)\s*$/;
const LENGTH_EXPR_RE = /\.(?:length|byteLength)\b|\bBuffer\.byteLength\s*\(/;
const ZERO_LEN_CMP_RE =
  /(?:\.(?:length|byteLength)\b|\bBuffer\.byteLength\s*\([^)]*\))\s*(?:===?|!==?)\s*0\b|\b0\s*(?:===?|!==?)\s*[A-Za-z0-9_$.]+\.(?:length|byteLength)\b/g;
const LOCAL_LEN_VAR_DECL_RE =
  /\b(?:const|let|var)\s+([A-Za-z_$][A-Za-z0-9_$]*)\s*=[^;\n]{0,120}(?:\.(?:length|byteLength)\b|\bBuffer\.byteLength\s*\()/g;

function hasLengthGuardInWindow(winLines) {
  const winText = winLines.join("\n");
  const stmts = winText.split(/[;\n{}]+/);
  for (const stmt of stmts) {
    if (!LENGTH_EXPR_RE.test(stmt)) continue;
    const cleaned = stmt.replace(ZERO_LEN_CMP_RE, "");
    if (LENGTH_EXPR_RE.test(cleaned) && /===?|!==?/.test(cleaned)) return true;
  }
  const lenVars = [];
  let m;
  LOCAL_LEN_VAR_DECL_RE.lastIndex = 0;
  while ((m = LOCAL_LEN_VAR_DECL_RE.exec(winText)) !== null) lenVars.push(m[1]);
  for (const stmt of stmts) {
    if (!lenVars.length || !/===?|!==?/.test(stmt)) continue;
    for (const v of lenVars) {
      const esc = v.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const varCmpRe = new RegExp(`(?:^|[^A-Za-z0-9_$])${esc}(?:$|[^A-Za-z0-9_$])`);
      if (!varCmpRe.test(stmt)) continue;
      const withoutZero = stmt.replace(
        new RegExp(`(?:^|[^A-Za-z0-9_$])${esc}\\s*(?:===?|!==?)\\s*0(?:$|[^A-Za-z0-9_$])|(?:^|[^A-Za-z0-9_$])0\\s*(?:===?|!==?)\\s*${esc}(?:$|[^A-Za-z0-9_$])`, "g"),
        " "
      );
      if (varCmpRe.test(withoutZero) && /===?|!==?/.test(withoutZero)) return true;
    }
  }
  return false;
}

function analyzeTimingSafeEqual(codeLines, rawLines, relPosix, parseSuppressionLine, recordFn) {
  for (let i = 0; i < codeLines.length; i += 1) {
    if ((rawLines[i]?.length ?? 0) > 1500) continue;
    const callMatch = /\btimingSafeEqual\s*\(/.exec(codeLines[i]);
    if (!callMatch) continue;
    const openIdx = codeLines[i].indexOf("(", callMatch.index);
    const { args } = extractCallArgs(codeLines, i, rawLines, openIdx, { maxLookahead: 5 });
    if (args.length >= 2 && IMMEDIATE_DIGEST_RE.test(args[0].trim()) && IMMEDIATE_DIGEST_RE.test(args[1].trim())) continue;
    const winLines = [];
    for (let k = Math.max(0, i - 8); k <= Math.min(codeLines.length - 1, i + 8); k += 1) {
      if ((rawLines[k]?.length ?? 0) <= 1500) winLines.push(codeLines[k]);
    }
    if (!hasLengthGuardInWindow(winLines)) {
      recordFn("security_sinks", {
        rule: "timing-unsafe-secret-comparison", location: `${relPosix}:L${i + 1}`,
        detail: "timingSafeEqual call lacks equal byte-length guard in surrounding window",
      }, supCtxAt(rawLines, i, parseSuppressionLine));
    }
  }
}

function analyzeJwtWeakOrUnverified(codeLines, cleanNoRegexLines, rawLines, relPosix, parseSuppressionLine, recordFn) {
  for (let i = 0; i < cleanNoRegexLines.length; i += 1) {
    if ((rawLines[i]?.length ?? 0) > 1500 || codeLines[i].trim() === "") continue;
    const line = cleanNoRegexLines[i];
    if (JWT_VERIFY_FALSE_RE.test(line)) {
      recordFn("security_sinks", {
        rule: "jwt-weak-or-unverified", location: `${relPosix}:L${i + 1}`,
        detail: "JWT verification explicitly disables signature checking",
      }, supCtxAt(rawLines, i, parseSuppressionLine));
      continue;
    }
    const algMatch = JWT_ALGORITHMS_START_RE.exec(line);
    if (!algMatch) continue;
    let slice = line.slice(algMatch.index);
    for (let j = i + 1; j < Math.min(cleanNoRegexLines.length, i + 8) && !slice.includes("]"); j += 1) {
      if ((rawLines[j]?.length ?? 0) > 1500) break;
      if (codeLines[j].trim() !== "") slice += ` ${cleanNoRegexLines[j]}`;
    }
    const endIdx = slice.indexOf("]");
    const arrSlice = endIdx >= 0 ? slice.slice(0, endIdx + 1) : slice;
    if (JWT_NONE_ALG_RE.test(arrSlice) || (JWT_ASYM_ALG_RE.test(arrSlice) && JWT_SYM_ALG_RE.test(arrSlice))) {
      recordFn("security_sinks", {
        rule: "jwt-weak-or-unverified", location: `${relPosix}:L${i + 1}`,
        detail: "JWT verification permits weak alg none or mixes asymmetric and symmetric algorithms",
      }, supCtxAt(rawLines, i, parseSuppressionLine));
    }
  }
}

function analyzeCorsReflection(codeLines, cleanNoRegexLines, rawLines, relPosix, parseSuppressionLine, recordFn) {
  for (let i = 0; i < cleanNoRegexLines.length; i += 1) {
    if ((rawLines[i]?.length ?? 0) > 1500 || codeLines[i].trim() === "") continue;
    if (CORS_HEADER_REFLECT_RE.test(cleanNoRegexLines[i])) {
      recordFn("security_sinks", {
        rule: "cors-credentials-origin-reflection", location: `${relPosix}:L${i + 1}`,
        detail: "CORS header reflects request Origin directly without allowlist validation",
      }, supCtxAt(rawLines, i, parseSuppressionLine));
      continue;
    }
    if (!CORS_ORIGIN_TRUE_RE.test(codeLines[i])) continue;
    for (let j = Math.max(0, i - 3); j <= Math.min(codeLines.length - 1, i + 3); j += 1) {
      if ((rawLines[j]?.length ?? 0) > 1500) continue;
      if (CORS_CREDENTIALS_TRUE_RE.test(codeLines[j]) && sameObjectBetween(codeLines, i, j, CORS_ORIGIN_TRUE_RE, CORS_CREDENTIALS_TRUE_RE)) {
        recordFn("security_sinks", {
          rule: "cors-credentials-origin-reflection", location: `${relPosix}:L${i + 1}`,
          detail: "CORS options enable permissive origin reflection alongside credentials",
        }, supCtxAt(rawLines, i, parseSuppressionLine));
        break;
      }
    }
  }
}

function analyzePrismaMassAssignment(codeLines, rawLines, relPosix, parseSuppressionLine, recordFn) {
  for (let i = 0; i < codeLines.length; i += 1) {
    if ((rawLines[i]?.length ?? 0) > 1500 || !PRISMA_MUTATE_START_RE.test(codeLines[i])) continue;
    let winText = "";
    for (let j = i; j < Math.min(codeLines.length, i + 6); j += 1) {
      if ((rawLines[j]?.length ?? 0) > 1500) break;
      winText += `${codeLines[j]}\n`;
      if (PRISMA_DATA_REQ_BODY_RE.test(winText)) {
        recordFn("security_sinks", {
          rule: "mass-assignment-or-proto-pollution", location: `${relPosix}:L${i + 1}`,
          detail: "Unvalidated req.body passed directly into ORM mutation data payload",
        }, supCtxAt(rawLines, i, parseSuppressionLine));
        break;
      }
      if (j > i && /\}\s*\)\s*;?/.test(codeLines[j])) break;
    }
  }
}

function stripJsCommentsFromTagLine(line, startInBlockComment) {
  let out = "";
  let copyFrom = 0;
  let inBlock = startInBlockComment;
  for (let i = 0; i < line.length; ) {
    if (inBlock) {
      const close = line.indexOf("*/", i);
      if (close === -1) return { line: out, inBlockComment: true };
      i = copyFrom = close + 2;
      inBlock = false;
      continue;
    }
    const ch = line[i];
    if (ch === '"' || ch === "'" || ch === "`") { i = skipQuoted(line, i); continue; }
    if (ch === "/" && line[i + 1] === "/") return { line: out + line.slice(copyFrom, i), inBlockComment: false };
    if (ch === "/" && line[i + 1] === "*") {
      out += line.slice(copyFrom, i) + " ";
      const close = line.indexOf("*/", i + 2);
      if (close === -1) return { line: out, inBlockComment: true };
      i = copyFrom = close + 2;
      continue;
    }
    i += 1;
  }
  return { line: copyFrom === 0 ? line : out + line.slice(copyFrom), inBlockComment: false };
}

function analyzeExternalScriptsMissingSri(rawLines, relPosix, ext, parseSuppressionLine, recordFn) {
  let inHtmlComment = false, inJsxComment = false, inBlockComment = false, inScriptTag = false;
  let scriptStartIdx = 0, scriptBuf = "", tagQuote = null, braceDepth = 0;

  for (let i = 0; i < rawLines.length; i += 1) {
    if (rawLines[i].length > 1500) {
      inScriptTag = false; scriptBuf = ""; tagQuote = null; braceDepth = 0; continue;
    }
    let line = rawLines[i];
    if (inHtmlComment) {
      const end = line.indexOf("-->");
      if (end === -1) continue;
      line = line.slice(end + 3); inHtmlComment = false;
    }
    if (inJsxComment) {
      const end = line.indexOf("*/}");
      if (end === -1) continue;
      line = line.slice(end + 3); inJsxComment = false;
    }
    line = line.replace(/<!--[\s\S]*?-->/g, " ").replace(/\{\/\*[\s\S]*?\*\/\}/g, " ");
    const htmlOpen = line.indexOf("<!--");
    if (htmlOpen !== -1) { line = line.slice(0, htmlOpen); inHtmlComment = true; }
    const jsxOpen = line.indexOf("{/*");
    if (jsxOpen !== -1) { line = line.slice(0, jsxOpen); inJsxComment = true; }
    if (ext !== ".html" && !inScriptTag) {
      const strippedRes = stripJsCommentsFromTagLine(line, inBlockComment);
      line = strippedRes.line; inBlockComment = strippedRes.inBlockComment;
      if (!line.trim()) continue;
    }
    for (let pos = 0; pos < line.length; ) {
      if (!inScriptTag) {
        const startMatch = SCRIPT_TAG_START_RE.exec(line.slice(pos));
        if (!startMatch) break;
        inScriptTag = true; scriptStartIdx = i; scriptBuf = "<script"; tagQuote = null; braceDepth = 0;
        pos += startMatch.index + startMatch[0].length;
        continue;
      }
      const ch = line[pos];
      if (tagQuote) {
        if (ch === "\\" && pos + 1 < line.length) { scriptBuf += line.slice(pos, pos + 2); pos += 2; continue; }
        if (ch === tagQuote) tagQuote = null;
        scriptBuf += ch; pos += 1; continue;
      }
      if (ch === '"' || ch === "'" || ch === "`") { tagQuote = ch; scriptBuf += ch; pos += 1; continue; }
      if (ext !== ".html" && ch === "{") { braceDepth += 1; scriptBuf += ch; pos += 1; continue; }
      if (ext !== ".html" && ch === "}" && braceDepth > 0) { braceDepth -= 1; scriptBuf += ch; pos += 1; continue; }
      if (ch === ">" && braceDepth === 0) {
        const openTag = `${scriptBuf}>`;
        if (CDN_SCRIPT_SRC_RE.test(openTag) && !/\bintegrity\s*=/i.test(openTag)) {
          recordFn("security_sinks", {
            rule: "external-script-missing-sri", location: `${relPosix}:L${scriptStartIdx + 1}`,
            detail: "External CDN script tag omits Subresource Integrity attribute",
          }, supCtxAt(rawLines, scriptStartIdx, parseSuppressionLine));
        }
        inScriptTag = false; scriptBuf = ""; tagQuote = null; braceDepth = 0; pos += 1; continue;
      }
      scriptBuf += ch; pos += 1;
    }
    if (inScriptTag) scriptBuf += " ";
  }
}

function hasUnsafeCspDirective(blockText) {
  const normalized = blockText.replace(CSP_EVAL_SANITIZE_RE, " ").replace(/\r?\n/g, " ");
  const segments = [];
  for (const part of normalized.split(";")) {
    for (const sub of part.split(CSP_DIRECTIVE_SPLIT_RE)) {
      const cleaned = sub.replace(/^[\s"'`,]+/, "").trim();
      if (cleaned) segments.push(cleaned);
    }
  }
  for (const seg of segments) {
    if (/'unsafe-eval'/i.test(seg)) return true;
    if (!CSP_SCRIPT_DIR_RE.test(seg)) continue;
    const tokens = seg.split(/[\s"'`,[\]()]+/).filter(Boolean);
    for (let idx = 1; idx < tokens.length; idx += 1) {
      if (tokens[idx] === "*" || /^https?:$/i.test(tokens[idx])) return true;
    }
  }
  return false;
}

function analyzeCspHeaders(codeLines, cleanNoRegexLines, rawLines, relPosix, ext, isConfigText, parseSuppressionLine, recordFn) {
  for (let i = 0; i < cleanNoRegexLines.length; i += 1) {
    if ((rawLines[i]?.length ?? 0) > 1500) continue;
    if (!isConfigText && ext !== ".html" && codeLines[i].trim() === "") continue;
    if (ext === ".html" && /^\s*<!--/.test(rawLines[i])) continue;
    if (!CSP_HEADER_RE.test(cleanNoRegexLines[i])) continue;
    const parts = [cleanNoRegexLines[i]];
    for (let j = i + 1; j < Math.min(cleanNoRegexLines.length, i + 6); j += 1) {
      if ((rawLines[j]?.length ?? 0) > 1500) break;
      const nextLine = cleanNoRegexLines[j];
      if (!nextLine.trim() || CSP_HEADER_RE.test(nextLine) || /^\s*[}\]]\s*[,;]?\s*$/.test(nextLine)) break;
      parts.push(nextLine);
    }
    if (hasUnsafeCspDirective(parts.join("\n"))) {
      recordFn("security_sinks", {
        rule: "csp-unsafe-eval-or-wildcard-script", location: `${relPosix}:L${i + 1}`,
        detail: "Content Security Policy permits unsafe evaluation or wildcard script sources",
      }, supCtxAt(rawLines, i, parseSuppressionLine));
    }
  }
}

function isStaticPythonStringArg(argText) {
  let s = String(argText || "").trim();
  if (!s) return false;
  if (/^[rRuU]["']/.test(s)) s = s.slice(1);
  if (s[0] !== '"' && s[0] !== "'") return false;
  const isTriple = s.startsWith('"""') || s.startsWith("'''");
  const delim = isTriple ? s.slice(0, 3) : s[0];
  for (let idx = delim.length; idx < s.length; ) {
    if (isTriple && s.startsWith(delim, idx)) return s.slice(idx + 3).trim() === "";
    if (!isTriple && s[idx] === delim) return s.slice(idx + 1).trim() === "";
    idx += s[idx] === "\\" && idx + 1 < s.length ? 2 : 1;
  }
  return false;
}

export function analyzePolyglotSecurity(ctx) {
  const { ext, relPosix, content, rawLines, codeLines, noRegexLines, isCode, isConfigText, isDockerfile, isGha, parseSuppressionLine, recordFn } = ctx;
  if (rawLines.every((l) => l.length > 1500)) return;
  const cleanNoRegexLines = buildCleanNoRegexLines(ext, isDockerfile, isGha, codeLines, noRegexLines);
  const effectiveCodeLines = ext === ".php" ? codeLines.map((l) => l.replace(/#.*$/, "")) : codeLines;

  if (isCode) {
    analyzeTimingSafeEqual(effectiveCodeLines, rawLines, relPosix, parseSuppressionLine, recordFn);
    analyzeJwtWeakOrUnverified(effectiveCodeLines, cleanNoRegexLines, rawLines, relPosix, parseSuppressionLine, recordFn);
    analyzeCorsReflection(effectiveCodeLines, cleanNoRegexLines, rawLines, relPosix, parseSuppressionLine, recordFn);
    if (/\.[cm]?[jt]sx?$/.test(ext)) analyzePrismaMassAssignment(effectiveCodeLines, rawLines, relPosix, parseSuppressionLine, recordFn);
    if ([".tsx", ".jsx", ".vue", ".svelte", ".astro", ".html"].includes(ext)) {
      analyzeExternalScriptsMissingSri(rawLines, relPosix, ext, parseSuppressionLine, recordFn);
    }
  }
  if (isCode || isConfigText) {
    analyzeCspHeaders(effectiveCodeLines, cleanNoRegexLines, rawLines, relPosix, ext, isConfigText, parseSuppressionLine, recordFn);
  }

  const hasNodeSerialize = isCode && /\.[cm]?[jt]sx?$/.test(ext) && /['"]node-serialize['"]/.test(content);
  const isPostMessageExt = /\.(?:[cm]?[jt]sx?|vue|svelte|astro|html)$/.test(ext);
  const isRemotePipeTarget = isDockerfile || isGha || ext === ".sh" || ext === ".bash" || ext === ".zsh";
  const isLedgerTarget = LEDGER_EXTS.has(ext);

  for (let i = 0; i < rawLines.length; i += 1) {
    if (rawLines[i].length > 1500) continue;
    const loc = `${relPosix}:L${i + 1}`;
    const supCtx = supCtxAt(rawLines, i, parseSuppressionLine);
    const codeLine = effectiveCodeLines[i] ?? "";
    const cleanLine = cleanNoRegexLines[i] ?? "";

    if (hasNodeSerialize && /\.unserialize\s*\(/.test(codeLine)) {
      recordFn("security_sinks", { rule: "polyglot-unsafe-deserialization", location: loc, detail: "node-serialize .unserialize() allows arbitrary code execution on untrusted input" }, supCtx);
    }
    if (ext === ".php" && /\bunserialize\s*\(/i.test(cleanLine)) {
      const re = /\bunserialize\s*\(/gi;
      let m;
      while ((m = re.exec(cleanLine)) !== null) {
        const { args } = extractCallArgs(cleanNoRegexLines, i, rawLines, cleanLine.indexOf("(", m.index), { maxLookahead: 5 });
        if (/\$_(?:GET|POST|REQUEST|COOKIE)\b/.test(args[0] || "") && !/['"]allowed_classes['"]\s*=>\s*false\b/i.test(args.slice(1).join(","))) {
          recordFn("security_sinks", { rule: "polyglot-unsafe-deserialization", location: loc, detail: "PHP unserialize() processes untrusted request input without allowed_classes => false" }, supCtx);
          break;
        }
      }
    }
    if ((ext === ".rb" && /\.permit!/.test(codeLine)) || (ext === ".php" && /\$guarded\s*=\s*\[\s*\]/.test(codeLine))) {
      recordFn("security_sinks", { rule: "mass-assignment-or-proto-pollution", location: loc, detail: "Permissive ORM mass-assignment configuration allows arbitrary attribute writes" }, supCtx);
    }
    if (ext === ".py" && /\brender_template_string\s*\(/.test(codeLine)) {
      const re = /\brender_template_string\s*\(/g;
      let m;
      while ((m = re.exec(codeLine)) !== null) {
        const { args } = extractCallArgs(codeLines, i, rawLines, codeLine.indexOf("(", m.index), { maxLookahead: 5, allowTripleQuotes: true });
        if (!isStaticPythonStringArg(args[0] || "")) {
          recordFn("security_sinks", { rule: "ssti-dynamic-template-compile", location: loc, detail: "render_template_string() compiles non-static template string" }, supCtx);
          break;
        }
      }
    }
    if (isCode && codeLine.trim() !== "" && /disallow-doctype-decl/i.test(cleanLine)) {
      const nextClean = (rawLines[i + 1]?.length ?? 0) <= 1500 ? (cleanNoRegexLines[i + 1] || "") : "";
      if (XXE_JAVA_FLAG_RE.test(`${cleanLine} ${nextClean}`)) {
        recordFn("security_sinks", { rule: "xxe-external-entities-enabled", location: loc, detail: "XML parser explicitly disables disallow-doctype-decl protection" }, supCtx);
      }
    }
    if (isCode && !NO_MONGO_WHERE_EXTS.has(ext) && codeLine.trim() !== "" && MONGO_WHERE_KEY_RE.test(cleanLine)) {
      recordFn("security_sinks", { rule: "nosql-operator-or-where-injection", location: loc, detail: "NoSQL $where operator permits server-side expression evaluation" }, supCtx);
    }
    if (ext === ".php") {
      PHP_LOOSE_CMP_RE.lastIndex = 0;
      let cmpMatch;
      while ((cmpMatch = PHP_LOOSE_CMP_RE.exec(codeLine)) !== null) {
        const cmpVar = cmpMatch[1] || cmpMatch[2] || "";
        if (cmpVar && !isPhpMetaVar(cmpVar)) {
          recordFn("security_sinks", { rule: "php-loose-security-comparison", location: loc, detail: "PHP loose comparison used on security-sensitive variable" }, supCtx);
          break;
        }
      }
    }
    if (isPostMessageExt && (ext === ".html" ? !/^\s*<!--/.test(rawLines[i]) : codeLine.trim() !== "") && /\.postMessage\s*\(/.test(cleanLine)) {
      const re = /\.postMessage\s*\(/g;
      let m;
      while ((m = re.exec(cleanLine)) !== null) {
        const { args } = extractCallArgs(cleanNoRegexLines, i, rawLines, cleanLine.indexOf("(", m.index), { maxLookahead: 3 });
        const targetArg = (args[1] || "").trim();
        if (targetArg === '"*"' || targetArg === "'*'" || targetArg === "`*`") {
          recordFn("security_sinks", { rule: "postmessage-wildcard-target", location: loc, detail: "postMessage() sends cross-window payload with wildcard targetOrigin" }, supCtx);
          break;
        }
      }
    }
    if (isRemotePipeTarget && REMOTE_PIPE_EXEC_RE.test(codeLine)) {
      recordFn("security_sinks", { rule: "unverified-remote-pipe-exec", location: loc, detail: "Remote download piped directly into shell without integrity verification" }, supCtx);
    }
    if (isCode && TEMP_WRITE_CALL_RE.test(codeLine) && TEMP_FIXED_TMP_RE.test(cleanLine)) {
      recordFn("architecture_hygiene", { rule: "predictable-temp-file-path", location: loc, detail: "File write/open targets a fixed /tmp path instead of a secure unique temp directory" }, supCtx);
    }
    if (isLedgerTarget && (((ext === ".sol" || ext === ".vy") && TX_ORIGIN_CMP_RE.test(codeLine)) || LEDGER_ZERO_SLIPPAGE_OR_DEADLINE_RE.test(codeLine))) {
      recordFn("security_sinks", { rule: "ledger-or-contract-safety-trap", location: loc, detail: "On-chain/ledger safety trap (tx.origin auth, zero slippage floor, or block-time deadline)" }, supCtx);
    }
  }
}

