/**
 * ProdSeal Deterministic Rules Catalog & Secret Redaction Engine
 * Zero runtime dependencies. Maps every static rule ID to its bucket,
 * severity, scoring pillar, and OWASP / CWE / WCAG standards metadata.
 */

import crypto from "node:crypto";

export const BUCKETS = Object.freeze([
  "secrets_and_env",
  "gate_bypasses",
  "security_sinks",
  "placeholders_and_slop",
  "ui_css_traps",
  "oversized_assets",
  "architecture_hygiene",
]);

export const SEVERITIES = Object.freeze(["P0", "P1", "P2", "P3"]);

export const PILLARS = Object.freeze([
  { id: "build_types_tests", title: "Build, Types, Tests & Anti-Gaming", maxPoints: 20 },
  { id: "architecture_dead_code", title: "Architecture, Duplication & Dead Code", maxPoints: 15 },
  { id: "copy_slop_brand", title: "Copy, Placeholders, Slop & Brand Hygiene", maxPoints: 15 },
  { id: "security_data_reliability", title: "Security, Secrets, Data & Reliability", maxPoints: 25 },
  { id: "domain_excellence", title: "Domain Excellence", maxPoints: 25 },
]);

export const DEFAULT_IGNORE_DIRS = new Set([
  "node_modules", ".git", ".hg", ".svn", ".next", ".nuxt", ".svelte-kit", ".astro",
  ".output", "dist", "build", "out", "coverage", ".turbo", ".vercel", ".netlify",
  ".wrangler", ".cache", "__pycache__", ".pytest_cache", ".mypy_cache", ".ruff_cache",
  ".venv", "venv", "env", "target", ".gradle", ".idea", "Pods", "DerivedData",
  ".audit", ".terraform", "vendor", "storybook-static", ".expo",
]);

export const CODE_EXTS = new Set([
  ".ts", ".tsx", ".js", ".jsx", ".mjs", ".cjs", ".vue", ".svelte", ".astro",
  ".py", ".go", ".rs", ".kt", ".kts", ".java", ".swift", ".rb", ".php", ".cs",
  ".css", ".scss", ".html", ".sql", ".prisma", ".tf", ".tfvars",
  ".sh", ".bash", ".zsh", ".ps1", ".xml", ".plist", ".xaml", ".csproj",
  ".sol", ".vy", ".move", ".graphql", ".gql", ".proto",
]);

export const JS_LIKE_EXTS = new Set([
  ".ts", ".tsx", ".js", ".jsx", ".mjs", ".cjs", ".vue", ".svelte", ".astro",
  ".java", ".kt", ".kts", ".cs", ".go", ".rs", ".swift", ".php", ".css", ".scss",
  ".sol", ".move", ".proto",
]);

export const HASH_COMMENT_EXTS = new Set([
  ".py", ".rb", ".sh", ".bash", ".zsh", ".ps1", ".yml", ".yaml", ".toml", ".tf", ".tfvars",
  ".vy", ".graphql", ".gql",
]);

export const UI_EXTS = new Set([".tsx", ".jsx", ".vue", ".svelte", ".astro", ".css", ".scss", ".html"]);

export const ASSET_EXTS = new Set([
  ".png", ".jpg", ".jpeg", ".gif", ".webp", ".avif", ".svg",
  ".mp4", ".webm", ".ttf", ".otf", ".woff", ".woff2", ".glb", ".gltf",
]);

export const SKIP_FILES = new Set([
  "package-lock.json", "pnpm-lock.yaml", "yarn.lock", "bun.lockb", "bun.lock",
  "Cargo.lock", "poetry.lock", "uv.lock", "go.sum",
]);

function defineRule(id, bucket, severity, pillar, title, standards, remediation) {
  return Object.freeze({
    id,
    bucket,
    severity,
    pillar,
    title,
    owasp: standards.owasp || null,
    cwe: standards.cwe || null,
    wcag: standards.wcag || null,
    remediation,
  });
}

export const RULES_CATALOG = Object.freeze([
  // 1. secrets_and_env (20+ providers & env hygiene)
  defineRule("env-not-gitignored", "secrets_and_env", "P0", "security_data_reliability",
    "Environment file is not excluded by .gitignore", { owasp: "A02:2021", cwe: "CWE-200" },
    "Add the .env file pattern to .gitignore and ensure live secrets are never committed."),
  defineRule("env-tracked-in-git", "secrets_and_env", "P0", "security_data_reliability",
    "Environment file is tracked by Git", { owasp: "A02:2021", cwe: "CWE-798" },
    "Untrack with git rm --cached, rotate all exposed credentials, and ignore via .gitignore."),
  defineRule("private-key-pem", "secrets_and_env", "P0", "security_data_reliability",
    "Embedded PEM private key material detected", { owasp: "A02:2021", cwe: "CWE-321" },
    "Remove private key from source, rotate key pair immediately, and load from a secrets manager."),
  defineRule("aws-access-key-id", "secrets_and_env", "P0", "security_data_reliability",
    "Hardcoded AWS Access Key ID detected", { owasp: "A02:2021", cwe: "CWE-798" },
    "Revoke the IAM access key, switch to OIDC/IAM roles, and load credentials via environment."),
  defineRule("aws-secret-access-key", "secrets_and_env", "P0", "security_data_reliability",
    "Hardcoded AWS Secret Access Key detected", { owasp: "A02:2021", cwe: "CWE-798" },
    "Rotate the AWS secret key immediately and inject credentials at runtime from IAM/Secrets Manager."),
  defineRule("gcp-service-account-key", "secrets_and_env", "P0", "security_data_reliability",
    "Google Cloud service account key JSON detected", { owasp: "A02:2021", cwe: "CWE-798" },
    "Revoke the GCP service account key and use Workload Identity Federation."),
  defineRule("google-api-key", "secrets_and_env", "P0", "security_data_reliability",
    "Hardcoded Google / Firebase API key detected", { owasp: "A02:2021", cwe: "CWE-798" },
    "Move the key to server environment variables and restrict API key referrers/quotas."),
  defineRule("openai-api-key", "secrets_and_env", "P0", "security_data_reliability",
    "Hardcoded OpenAI API key detected", { owasp: "A02:2021", cwe: "CWE-798" },
    "Revoke the OpenAI key in the dashboard and inject via server-side environment variables."),
  defineRule("anthropic-api-key", "secrets_and_env", "P0", "security_data_reliability",
    "Hardcoded Anthropic API key detected", { owasp: "A02:2021", cwe: "CWE-798" },
    "Revoke the Anthropic key and load it exclusively on the server via environment variables."),
  defineRule("stripe-secret-key", "secrets_and_env", "P0", "security_data_reliability",
    "Hardcoded Stripe secret or restricted key detected", { owasp: "A02:2021", cwe: "CWE-798" },
    "Roll the Stripe key immediately and store it only in server-side secret configuration."),
  defineRule("stripe-webhook-secret", "secrets_and_env", "P0", "security_data_reliability",
    "Hardcoded Stripe webhook signing secret detected", { owasp: "A02:2021", cwe: "CWE-798" },
    "Roll the webhook signing secret and read it from server environment variables."),
  defineRule("github-classic-token", "secrets_and_env", "P0", "security_data_reliability",
    "Hardcoded GitHub classic token detected", { owasp: "A02:2021", cwe: "CWE-798" },
    "Revoke the token in GitHub Settings and use short-lived GitHub App or Actions OIDC tokens."),
  defineRule("github-fine-grained-pat", "secrets_and_env", "P0", "security_data_reliability",
    "Hardcoded GitHub fine-grained personal access token detected", { owasp: "A02:2021", cwe: "CWE-798" },
    "Revoke the fine-grained PAT immediately and inject via CI/runtime secret store."),
  defineRule("gitlab-token", "secrets_and_env", "P0", "security_data_reliability",
    "Hardcoded GitLab access token detected", { owasp: "A02:2021", cwe: "CWE-798" },
    "Revoke the GitLab PAT and supply it through protected CI/CD variables."),
  defineRule("slack-token", "secrets_and_env", "P0", "security_data_reliability",
    "Hardcoded Slack API token detected", { owasp: "A02:2021", cwe: "CWE-798" },
    "Revoke the Slack token in app settings and move it to runtime secret storage."),
  defineRule("slack-webhook-url", "secrets_and_env", "P0", "security_data_reliability",
    "Hardcoded Slack incoming webhook URL detected", { owasp: "A02:2021", cwe: "CWE-798" },
    "Regenerate the Slack webhook URL and pass it via server environment variables."),
  defineRule("npm-access-token", "secrets_and_env", "P0", "security_data_reliability",
    "Hardcoded npm access token detected", { owasp: "A02:2021", cwe: "CWE-798" },
    "Revoke the npm token and publish via trusted OIDC provenance or CI secrets."),
  defineRule("pypi-api-token", "secrets_and_env", "P0", "security_data_reliability",
    "Hardcoded PyPI API token detected", { owasp: "A02:2021", cwe: "CWE-798" },
    "Revoke the PyPI token and configure PyPI Trusted Publishing (OIDC)."),
  defineRule("huggingface-token", "secrets_and_env", "P0", "security_data_reliability",
    "Hardcoded Hugging Face access token detected", { owasp: "A02:2021", cwe: "CWE-798" },
    "Invalidate the Hugging Face token and load HF_TOKEN from the runtime environment."),
  defineRule("groq-api-key", "secrets_and_env", "P0", "security_data_reliability",
    "Hardcoded Groq API key detected", { owasp: "A02:2021", cwe: "CWE-798" },
    "Rotate the Groq API key and store it exclusively in server secrets."),
  defineRule("sendgrid-api-key", "secrets_and_env", "P0", "security_data_reliability",
    "Hardcoded SendGrid API key detected", { owasp: "A02:2021", cwe: "CWE-798" },
    "Delete and recreate the SendGrid key and inject it via environment variables."),
  defineRule("shopify-access-token", "secrets_and_env", "P0", "security_data_reliability",
    "Hardcoded Shopify Admin API token detected", { owasp: "A02:2021", cwe: "CWE-798" },
    "Rotate the Shopify Admin token and load it server-side from secret storage."),
  defineRule("supabase-service-token", "secrets_and_env", "P0", "security_data_reliability",
    "Hardcoded Supabase personal/service token detected", { owasp: "A02:2021", cwe: "CWE-798" },
    "Revoke the Supabase token and supply it only in trusted backend environments."),
  defineRule("jwt-hardcoded-token", "secrets_and_env", "P0", "security_data_reliability",
    "Hardcoded signed JWT credential detected", { owasp: "A02:2021", cwe: "CWE-798" },
    "Remove the hardcoded JWT, rotate its signing secret, and issue tokens dynamically."),
  defineRule("db-url-embedded-credentials", "secrets_and_env", "P0", "security_data_reliability",
    "Database connection URL with embedded credentials detected", { owasp: "A02:2021", cwe: "CWE-798" },
    "Rotate the database password and inject DATABASE_URL from a runtime secrets manager."),
  defineRule("client-exposed-sensitive-env", "secrets_and_env", "P0", "security_data_reliability",
    "Sensitive credential exposed via client-bundled env prefix", { owasp: "A02:2021", cwe: "CWE-200" },
    "Remove the public client prefix (NEXT_PUBLIC_/VITE_/EXPO_PUBLIC_/PUBLIC_/REACT_APP_) and keep secret server-side."),
  defineRule("env-template-live-secret", "secrets_and_env", "P0", "security_data_reliability",
    "Non-placeholder secret value committed inside .env template", { owasp: "A02:2021", cwe: "CWE-798" },
    "Rotate the leaked credential and replace the template value with a safe placeholder like YOUR_API_KEY."),
  defineRule("hardcoded-secret-assignment", "secrets_and_env", "P0", "security_data_reliability",
    "Hardcoded secret literal assigned in source code", { owasp: "A02:2021", cwe: "CWE-798" },
    "Rotate the credential and read it from process.env or a managed secret store."),
  defineRule("telegram-bot-token", "secrets_and_env", "P0", "security_data_reliability",
    "Hardcoded Telegram Bot API token detected", { owasp: "A02:2021", cwe: "CWE-798" },
    "Revoke the bot token via @BotFather and inject TELEGRAM_BOT_TOKEN from runtime secrets."),
  defineRule("discord-webhook-url", "secrets_and_env", "P0", "security_data_reliability",
    "Hardcoded Discord incoming webhook URL detected", { owasp: "A02:2021", cwe: "CWE-798" },
    "Delete and regenerate the Discord webhook URL and supply it via server environment variables."),
  defineRule("openrouter-api-key", "secrets_and_env", "P0", "security_data_reliability",
    "Hardcoded OpenRouter API key detected", { owasp: "A02:2021", cwe: "CWE-798" },
    "Revoke the OpenRouter key in dashboard settings and load it from server environment secrets."),
  defineRule("cloudflare-api-token", "secrets_and_env", "P0", "security_data_reliability",
    "Hardcoded Cloudflare API token detected", { owasp: "A02:2021", cwe: "CWE-798" },
    "Roll the Cloudflare API token and inject it exclusively via CI or server-side secret configuration."),
  defineRule("digitalocean-access-token", "secrets_and_env", "P0", "security_data_reliability",
    "Hardcoded DigitalOcean access token detected", { owasp: "A02:2021", cwe: "CWE-798" },
    "Revoke the DigitalOcean token in the control panel and load credentials from a secret store."),
  defineRule("vault-or-age-secret-key", "secrets_and_env", "P0", "security_data_reliability",
    "Hardcoded HashiCorp Vault token or age secret key detected", { owasp: "A02:2021", cwe: "CWE-798" },
    "Revoke the Vault token or rotate the age identity key and keep secret keys outside the repository."),
  defineRule("crypto-private-key-hex", "secrets_and_env", "P0", "security_data_reliability",
    "Hardcoded 32-byte hexadecimal cryptographic private key detected", { owasp: "A02:2021", cwe: "CWE-798" },
    "Remove the hardcoded signing key, sweep/rotate affected accounts, and use an HSM, KMS, or runtime secret store."),

  // 2. gate_bypasses
  defineRule("ignore-build-errors", "gate_bypasses", "P1", "build_types_tests",
    "TypeScript build errors suppressed via ignoreBuildErrors: true", { owasp: "A04:2021", cwe: "CWE-754" },
    "Remove ignoreBuildErrors: true and fix the underlying TypeScript errors."),
  defineRule("ignore-during-builds", "gate_bypasses", "P1", "build_types_tests",
    "Lint errors suppressed via ignoreDuringBuilds: true", { owasp: "A04:2021", cwe: "CWE-754" },
    "Remove ignoreDuringBuilds: true and resolve lint violations before shipping."),
  defineRule("ts-ignore-or-nocheck", "gate_bypasses", "P1", "build_types_tests",
    "Type checking bypassed with @ts-ignore or @ts-nocheck", { owasp: "A04:2021", cwe: "CWE-704" },
    "Fix the type definition instead of suppressing TypeScript errors."),
  defineRule("eslint-or-biome-disable", "gate_bypasses", "P2", "build_types_tests",
    "Linter rule disabled inline (eslint-disable / biome-ignore)", { cwe: "CWE-710" },
    "Resolve the root lint violation rather than suppressing the rule inline."),
  defineRule("python-type-ignore", "gate_bypasses", "P2", "build_types_tests",
    "Python type checking suppressed via # type: ignore", { cwe: "CWE-704" },
    "Add accurate type annotations or narrow types instead of ignoring type errors."),
  defineRule("skipped-test", "gate_bypasses", "P1", "build_types_tests",
    "Test case disabled via skip/ignore directive", { cwe: "CWE-710" },
    "Re-enable and fix the skipped test or remove obsolete test cases explicitly."),
  defineRule("swallowed-empty-catch", "gate_bypasses", "P1", "architecture_dead_code",
    "Empty or comment-only catch/except block swallows failures silently", { owasp: "A09:2021", cwe: "CWE-390" },
    "Handle the error explicitly, log structured diagnostic context, or rethrow a typed error."),

  // 3. security_sinks
  defineRule("raw-html-injection", "security_sinks", "P1", "security_data_reliability",
    "Raw HTML injection sink (dangerouslySetInnerHTML / v-html / innerHTML)", { owasp: "A03:2021", cwe: "CWE-79" },
    "Avoid raw HTML injection or sanitize untrusted HTML with DOMPurify/strict allowlists before rendering."),
  defineRule("dynamic-code-eval", "security_sinks", "P0", "security_data_reliability",
    "Dynamic code execution sink (eval / new Function)", { owasp: "A03:2021", cwe: "CWE-95" },
    "Replace eval()/new Function() with declarative parsing or safe data-driven dispatch."),
  defineRule("shell-exec-sink", "security_sinks", "P0", "security_data_reliability",
    "Shell command execution sink (exec / shell=True / os.system)", { owasp: "A03:2021", cwe: "CWE-78" },
    "Use argument-array APIs (execFile/spawn with shell: false, subprocess.run([...], shell=False))."),
  defineRule("wildcard-cors", "security_sinks", "P2", "security_data_reliability",
    "Permissive wildcard CORS origin (*)", { owasp: "A05:2021", cwe: "CWE-942" },
    "Restrict Access-Control-Allow-Origin to an explicit allowlist of trusted origins."),
  defineRule("python-unsafe-deserialization", "security_sinks", "P0", "security_data_reliability",
    "Unsafe Python deserialization (pickle / yaml.load without SafeLoader)", { owasp: "A08:2021", cwe: "CWE-502" },
    "Use yaml.safe_load() or JSON/MsgPack instead of pickle or unsafe yaml.load()."),
  defineRule("tls-verification-disabled", "security_sinks", "P0", "security_data_reliability",
    "TLS certificate verification explicitly disabled", { owasp: "A02:2021", cwe: "CWE-295" },
    "Re-enable TLS certificate verification and configure proper CA trust bundles."),
  defineRule("gha-script-injection", "security_sinks", "P0", "domain_excellence",
    "GitHub Actions untrusted event context interpolated inside run script", { owasp: "A03:2021", cwe: "CWE-78" },
    "Pass untrusted github.event.* expressions through step env: variables and quote them safely."),
  defineRule("gha-unpinned-action", "security_sinks", "P1", "domain_excellence",
    "GitHub Actions third-party action not pinned to a full commit SHA", { owasp: "A08:2021", cwe: "CWE-829" },
    "Pin external GitHub Actions to an immutable 40-character commit SHA with a version comment."),
  defineRule("gha-pull-request-target", "security_sinks", "P1", "domain_excellence",
    "High-privilege pull_request_target trigger requires fork-checkout audit", { owasp: "A08:2021", cwe: "CWE-829" },
    "Prefer pull_request or ensure pull_request_target never checks out or executes untrusted PR head code."),
  defineRule("dockerfile-root-user", "security_sinks", "P1", "domain_excellence",
    "Container runs as root user in Dockerfile", { owasp: "A05:2021", cwe: "CWE-250" },
    "Create and switch to a dedicated non-root USER in the final container stage."),
  defineRule("dockerfile-latest-tag", "security_sinks", "P1", "domain_excellence",
    "Dockerfile base image uses mutable :latest or untagged reference", { owasp: "A08:2021", cwe: "CWE-829" },
    "Pin base images to an explicit version tag and immutable sha256 digest."),
  defineRule("terraform-public-or-unencrypted", "security_sinks", "P0", "domain_excellence",
    "Terraform resource exposes public access or disables encryption", { owasp: "A05:2021", cwe: "CWE-732" },
    "Restrict CIDR ranges, block public bucket/DB access, and enable encryption at rest."),
  defineRule("float-currency-column", "security_sinks", "P1", "domain_excellence",
    "Floating-point column used for monetary/currency amount", { owasp: "A04:2021", cwe: "CWE-681" },
    "Store monetary values as integer minor units (BIGINT/INTEGER) or fixed-precision DECIMAL/NUMERIC."),
  defineRule("sql-string-interpolation", "security_sinks", "P0", "security_data_reliability",
    "Dynamic SQL query constructed via string interpolation", { owasp: "A03:2021", cwe: "CWE-89" },
    "Use parameterized queries or prepared statements with bound parameters."),
  defineRule("electron-mobile-insecure-config", "security_sinks", "P0", "domain_excellence",
    "Insecure Electron or mobile transport/isolation setting", { owasp: "A05:2021", cwe: "CWE-16" },
    "Enable contextIsolation, disable nodeIntegration, and enforce HTTPS/TLS transport security."),
  defineRule("jwt-weak-or-unverified", "security_sinks", "P0", "security_data_reliability",
    "JWT verification allows alg none, disabled signature verification, or mixed RS/HS algorithms", { owasp: "A07:2021", cwe: "CWE-347" },
    "Pin JWT verification to an explicit single-family algorithm list and never disable signature verification."),
  defineRule("polyglot-unsafe-deserialization", "security_sinks", "P0", "security_data_reliability",
    "Unsafe native deserialization sink across Java, C#, PHP, Ruby, or Node.js", { owasp: "A08:2021", cwe: "CWE-502" },
    "Replace unsafe object deserializers with strict schema-validated JSON or protobuf parsers."),
  defineRule("xxe-external-entities-enabled", "security_sinks", "P0", "security_data_reliability",
    "XML parser enables external entity resolution or permits DOCTYPE declarations", { owasp: "A05:2021", cwe: "CWE-611" },
    "Disable DOCTYPE declarations and external entity/DTD resolution in XML parser configuration."),
  defineRule("ssti-dynamic-template-compile", "security_sinks", "P0", "security_data_reliability",
    "Server-side template compiled directly from untrusted request input", { owasp: "A03:2021", cwe: "CWE-1336" },
    "Render precompiled static templates and pass user values strictly as escaped template context data."),
  defineRule("nosql-operator-or-where-injection", "security_sinks", "P0", "security_data_reliability",
    "NoSQL $where operator or unsanitized request object passed to database query", { owasp: "A03:2021", cwe: "CWE-943" },
    "Validate and pick explicit primitive query fields via schema validation and avoid $where operators."),
  defineRule("mass-assignment-or-proto-pollution", "security_sinks", "P1", "security_data_reliability",
    "Unfiltered request input passed to ORM mass assignment or prototype mutation", { owasp: "A01:2021", cwe: "CWE-915" },
    "Explicitly allowlist mutable fields via DTOs or validation schemas and avoid Object.setPrototypeOf on request data."),
  defineRule("php-loose-security-comparison", "security_sinks", "P0", "security_data_reliability",
    "PHP loose comparison operator used on security-sensitive token, hash, or credential", { owasp: "A07:2021", cwe: "CWE-697" },
    "Use strict identity operators (=== / !==) or hash_equals() for security comparisons in PHP."),
  defineRule("timing-unsafe-secret-comparison", "security_sinks", "P1", "security_data_reliability",
    "Non-constant-time comparison or unguarded-length timingSafeEqual on secret or signature", { owasp: "A02:2021", cwe: "CWE-208" },
    "Verify equal byte lengths before calling timingSafeEqual() instead of direct equality operators."),
  defineRule("cors-credentials-origin-reflection", "security_sinks", "P0", "security_data_reliability",
    "CORS configuration reflects untrusted request Origin or pairs permissive origin with credentials", { owasp: "A05:2021", cwe: "CWE-942" },
    "Check request Origin against an explicit trusted allowlist before echoing CORS headers or enabling credentials."),
  defineRule("postmessage-wildcard-target", "security_sinks", "P1", "security_data_reliability",
    "Cross-window postMessage call specifies wildcard target origin", { owasp: "A01:2021", cwe: "CWE-346" },
    "Pass an explicit targetOrigin URL rather than a wildcard when sending sensitive data with postMessage()."),
  defineRule("csp-unsafe-eval-or-wildcard-script", "security_sinks", "P1", "security_data_reliability",
    "Content Security Policy allows unsafe evaluation or wildcard/broad scheme script sources", { owasp: "A05:2021", cwe: "CWE-693" },
    "Remove unsafe-eval and wildcard or broad scheme script-src entries and enforce strict nonces or hashes."),
  defineRule("unverified-remote-pipe-exec", "security_sinks", "P1", "domain_excellence",
    "Remote script downloaded and piped directly to a shell interpreter without verification", { owasp: "A08:2021", cwe: "CWE-829" },
    "Download artifacts to disk, verify cryptographic checksums or signatures, and then execute."),
  defineRule("ledger-or-contract-safety-trap", "security_sinks", "P1", "domain_excellence",
    "On-chain or ledger safety trap (tx.origin auth, zero slippage floor, or block-timestamp deadline)", { owasp: "A04:2021", cwe: "CWE-682" },
    "Use msg.sender instead of tx.origin, enforce non-zero caller slippage bounds, and use off-chain expiry deadlines."),
  defineRule("external-script-missing-sri", "security_sinks", "P2", "domain_excellence",
    "External CDN script tag lacks Subresource Integrity verification", { owasp: "A08:2021", cwe: "CWE-353" },
    "Pin third-party CDN scripts to immutable versions and specify integrity and crossorigin attributes."),

  // 4. placeholders_and_slop
  defineRule("placeholder-copy", "placeholders_and_slop", "P1", "copy_slop_brand",
    "Placeholder or starter template copy left in source", {},
    "Replace placeholder/lorem/starter text with production copy."),
  defineRule("todo-fixme-hack", "placeholders_and_slop", "P2", "copy_slop_brand",
    "Unresolved TODO / FIXME / HACK / XXX marker", {},
    "Resolve the unfinished task or track it in the issue tracker instead of leaving production markers."),
  defineRule("debug-statement", "placeholders_and_slop", "P2", "copy_slop_brand",
    "Stray debug logging or breakpoint statement", { cwe: "CWE-489" },
    "Remove debug statements or route operational telemetry through a structured logger."),
  defineRule("browser-alert", "placeholders_and_slop", "P2", "copy_slop_brand",
    "Blocking browser alert()/confirm()/prompt() dialog in production code", {},
    "Replace native browser popups with an accessible inline notice or modal dialog."),
  defineRule("hardcoded-dev-endpoint-or-dummy-contact", "placeholders_and_slop", "P1", "copy_slop_brand",
    "Hardcoded localhost/dev endpoint or dummy contact detail", { cwe: "CWE-489" },
    "Read service endpoints and support contact details from environment/runtime configuration."),
  defineRule("rust-unimplemented-panic", "placeholders_and_slop", "P1", "copy_slop_brand",
    "Unfinished Rust todo!() or unimplemented!() macro can panic at runtime", { cwe: "CWE-617" },
    "Implement the missing branch or return a typed Result error instead of panicking."),

  // 5. ui_css_traps
  defineRule("100vw-scrollbar-trap", "ui_css_traps", "P2", "domain_excellence",
    "100vw / w-screen can exceed viewport width when vertical scrollbar is visible", { wcag: "WCAG 2.2 1.4.10" },
    "Use width: 100% / w-full (or max-w-full) to avoid horizontal scrollbar overflow."),
  defineRule("100vh-mobile-viewport-trap", "ui_css_traps", "P2", "domain_excellence",
    "100vh / h-screen clips under dynamic mobile browser chrome without dvh/svh fallback", { wcag: "WCAG 2.2 1.4.10" },
    "Use 100dvh / min-h-dvh (or pair a 100vh fallback directly above 100dvh)."),
  defineRule("overflow-x-hidden-bandaid", "ui_css_traps", "P2", "domain_excellence",
    "overflow-x: hidden can mask real horizontal overflow and break position: sticky", { wcag: "WCAG 2.2 1.4.10" },
    "Fix the underlying overflowing child element or use overflow-x: clip only where intentional."),
  defineRule("css-important-override", "ui_css_traps", "P3", "domain_excellence",
    "CSS !important override signals specificity conflict", {},
    "Refactor cascade order or CSS layers (@layer) instead of relying on !important."),

  // 6. oversized_assets
  defineRule("asset-over-300kb", "oversized_assets", "P2", "domain_excellence",
    "Static asset exceeds 300 KB performance budget", {},
    "Compress, resize, convert to WebP/AVIF, or stream/lazy-load oversized media assets."),
  defineRule("unoptimized-raster-over-180kb", "oversized_assets", "P3", "domain_excellence",
    "Raster PNG/JPEG exceeds 180 KB optimization target", {},
    "Convert to WebP/AVIF or re-encode with lossless/perceptual compression."),

  // 7. architecture_hygiene
  defineRule("invalid-package-json", "architecture_hygiene", "P0", "build_types_tests",
    "Malformed package.json cannot be parsed", {},
    "Fix JSON syntax errors in package.json so tooling and builds can parse manifest metadata."),
  defineRule("stale-backup-file", "architecture_hygiene", "P2", "architecture_dead_code",
    "Stale backup or duplicate file committed to repository", {},
    "Delete backup artifacts (*.bak, *.old, *.orig, Copy of *) and rely on Git history."),
  defineRule("large-module-over-1200-loc", "architecture_hygiene", "P3", "architecture_dead_code",
    "Oversized source module (> 1200 LOC) may mix responsibilities", {},
    "Split cohesive domain logic, IO adapters, and presentation helpers into focused modules."),
  defineRule("go-default-http-no-timeout", "architecture_hygiene", "P2", "security_data_reliability",
    "Go default http.Get/Post/Do call has no request timeout", { owasp: "A05:2021", cwe: "CWE-400" },
    "Use a dedicated &http.Client{Timeout: ...} or http.NewRequestWithContext with a deadline."),
  defineRule("predictable-temp-file-path", "architecture_hygiene", "P2", "security_data_reliability",
    "Hardcoded temporary file path risks symlink attacks or concurrent collisions", { owasp: "A01:2021", cwe: "CWE-377" },
    "Allocate unique temporary paths via os.tmpdir() with mkdtempSync/CreateTemp rather than fixed paths."),
  defineRule("mutating-lint-script", "gate_bypasses", "P1", "build_types_tests",
    "Lint script mutates source files via --fix or --write during verification", { cwe: "CWE-710" },
    "Remove --fix/--write from read-only lint scripts and keep auto-fixing under a separate lint:fix script."),
  defineRule("zod-partial-default-injection", "architecture_hygiene", "P1", "security_data_reliability",
    "Zod .partial() on schema with .default() or .refine() can inject defaults or throw at runtime", { owasp: "A04:2021", cwe: "CWE-20" },
    "Define explicit partial update schemas without .default() and assert {} parses to {}."),
  defineRule("uploads-dir-not-gitignored", "secrets_and_env", "P1", "security_data_reliability",
    "Runtime uploads directory is not excluded by .gitignore", { owasp: "A01:2021", cwe: "CWE-200" },
    "Add runtime uploads/ directories to .gitignore and remove committed runtime uploads."),
  defineRule("css-specificity-overlay-trap", "ui_css_traps", "P2", "domain_excellence",
    "Overlay width selector or negative-margin footer can clip or override responsive sizing", { wcag: "WCAG 2.2 1.4.10" },
    "Avoid combining attribute-selector widths like data-[side=right]:w-3/4 with sm:max-w-* or negative-margin DialogFooter classes inside p-0 overflow-hidden modals."),
  defineRule("native-blocking-messagebox", "placeholders_and_slop", "P2", "domain_excellence",
    "Raw OS MessageBox.Show() breaks themed non-blocking desktop UI parity", {},
    "Replace raw OS MessageBox.Show() calls with the application's themed non-blocking dialog component."),
  defineRule("native-tiny-font-size", "ui_css_traps", "P2", "domain_excellence",
    "Sub-10pt XAML FontSize degrades legibility on desktop displays", { wcag: "WCAG 2.2 1.4.4" },
    "Raise sub-10pt XAML FontSize values to readable typography tokens (>= 12px)."),
  defineRule("native-destructive-default-checked", "security_sinks", "P1", "domain_excellence",
    "Destructive data-removal checkbox defaults to IsChecked=\"True\"", { owasp: "A04:2021", cwe: "CWE-1188" },
    "Set destructive data-removal checkboxes to IsChecked=\"False\" by default and require explicit user opt-in."),
  defineRule("hardcoded-staging-origin", "placeholders_and_slop", "P1", "copy_slop_brand",
    "Hardcoded staging origin or endpoint defaulted in production-reachable code", { cwe: "CWE-489" },
    "Resolve staging vs production origins from build/runtime configuration instead of defaulting to a staging endpoint."),
]);

export const RULES_BY_ID = Object.freeze(
  Object.fromEntries(RULES_CATALOG.map((rule) => [rule.id, rule]))
);

export function getRuleMeta(ruleId) {
  if (RULES_BY_ID[ruleId]) return RULES_BY_ID[ruleId];
  return Object.freeze({
    id: ruleId,
    bucket: "architecture_hygiene",
    severity: "P2",
    pillar: "architecture_dead_code",
    title: ruleId,
    owasp: null,
    cwe: null,
    wcag: null,
    remediation: "Review finding and address the underlying defect.",
  });
}

// --- Pattern Tables ---

export const SECRET_SPAN_PATTERNS = Object.freeze([
  { id: "private-key-pem", re: /-----BEGIN\s+(?:RSA\s+|EC\s+|DSA\s+|OPENSSH\s+|PGP\s+|ENCRYPTED\s+)?PRIVATE\s+KEY-----/g },
  { id: "aws-access-key-id", re: /\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/g },
  { id: "aws-secret-access-key", re: /(?:aws_secret_access_key|AWS_SECRET_ACCESS_KEY)\s*[:=]\s*['"]?[A-Za-z0-9/+=]{40}['"]?/g },
  { id: "gcp-service-account-key", re: /"private_key_id"\s*:\s*"[0-9a-f]{32,}"/g },
  { id: "google-api-key", re: /\bAIza[0-9A-Za-z_-]{32,}\b/g },
  { id: "anthropic-api-key", re: /\bsk-ant-(?:api\d{2}-)?[A-Za-z0-9_-]{20,}\b/g },
  { id: "openrouter-api-key", re: /\bsk-or-v1-[a-f0-9]{64}\b/g },
  { id: "openai-api-key", re: /\bsk-(?:proj-|svcacct-|admin-)?(?!ant-|or-v1-)[A-Za-z0-9_-]{20,}\b/g },
  { id: "stripe-secret-key", re: /\b(?:sk|rk)_(?:live|test)_[0-9A-Za-z]{16,}\b/g },
  { id: "stripe-webhook-secret", re: /\bwhsec_[0-9A-Za-z]{20,}\b/g },
  { id: "github-fine-grained-pat", re: /\bgithub_pat_[A-Za-z0-9_]{22,}\b/g },
  { id: "github-classic-token", re: /\b(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{24,}\b/g },
  { id: "gitlab-token", re: /\bglpat-[0-9A-Za-z_-]{20,}\b/g },
  { id: "slack-token", re: /\bxox[baprs]-[0-9A-Za-z-]{18,}\b/g },
  { id: "slack-webhook-url", re: /https:\/\/hooks\.slack\.com\/services\/T[A-Z0-9]{8,}\/B[A-Z0-9]{8,}\/[A-Za-z0-9]{20,}/g },
  { id: "telegram-bot-token", re: /\b\d{8,10}:AA[A-Za-z0-9_-]{31,36}\b/g },
  { id: "discord-webhook-url", re: /https:\/\/(?:ptb\.|canary\.)?discord(?:app)?\.com\/api(?:\/v\d+)?\/webhooks\/\d{17,20}\/[A-Za-z0-9_-]{60,}/g },
  { id: "cloudflare-api-token", re: /\bcfut_[A-Za-z0-9_-]{32,}\b/g },
  { id: "digitalocean-access-token", re: /\bdo[po]_v1_[a-f0-9]{64}\b/g },
  { id: "vault-or-age-secret-key", re: /\bhvs\.[A-Za-z0-9_-]{24,}\b|\bAGE-SECRET-KEY-1[QPZRY9X8GF2TVDW0S3JN54KHCE6MUUA7L]{58}\b/g },
  { id: "npm-access-token", re: /\bnpm_[A-Za-z0-9]{30,}\b/g },
  { id: "pypi-api-token", re: /\bpypi-[A-Za-z0-9_-]{32,}\b/g },
  { id: "huggingface-token", re: /\bhf_[A-Za-z0-9]{24,}\b/g },
  { id: "groq-api-key", re: /\bgsk_[A-Za-z0-9]{24,}\b/g },
  { id: "sendgrid-api-key", re: /\bSG\.[A-Za-z0-9_-]{16,}\.[A-Za-z0-9_-]{24,}\b/g },
  { id: "shopify-access-token", re: /\bshpat_[a-fA-F0-9]{32}\b/g },
  { id: "supabase-service-token", re: /\bsbp_[a-f0-9]{32,}\b/g },
  { id: "jwt-hardcoded-token", re: /\beyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/g },
  {
    id: "db-url-embedded-credentials",
    re: /\b(?:postgres(?:ql)?|mysql2?|mariadb|mongodb(?:\+srv)?|redis|rediss|amqp|amqps|mssql):\/\/([^:\s'"`<>/@]+):([^@\s'"`<>]+)@([^\s'"`<>]+)/gi,
    isDbUrl: true,
  },
  {
    id: "client-exposed-sensitive-env",
    re: /\b(?:NEXT_PUBLIC|VITE|REACT_APP|EXPO_PUBLIC|PUBLIC|NUXT_PUBLIC|NG_APP)_[A-Z0-9_]*(?:SECRET|PRIVATE|SERVICE_ROLE|PASSWORD|PASSWD|DATABASE_URL|ADMIN_KEY|WEBHOOK_SECRET|AUTH_TOKEN|ACCESS_KEY)[A-Z0-9_]*\b/g,
    preserveMatchInRedacted: true,
  },
  {
    id: "crypto-private-key-hex",
    re: /['"]?\b(?:[A-Za-z0-9_]*(?:private_?key|priv_?key|signing_?key|deployer_?key)|fromPrivateKey|Account\.from_key|new\s+Wallet)['"]?\s*[:=(]\s*(['"`]?)((?:0x)?[0-9a-fA-F]{64})\1/gi,
    isHexPrivateKey: true,
  },
  {
    id: "hardcoded-secret-assignment",
    re: /\b[A-Za-z0-9_]*(?:api_?key|secret_?key|private_?key|priv_?key|signing_?key|auth_?token|client_?secret|db_?password|database_?password|webhook_?secret|signing_?secret|bot_?token|access_?token|refresh_?token|bearer_?token|session_?secret|cookie_?secret|encryption_?key|master_?(?:key|password))\s*[:=]\s*(['"`])([A-Za-z0-9/+=_!@#$%^&*.-]{16,})\1/gi,
    isAssignment: true,
  },
]);

export const CODE_GATE_PATTERNS = Object.freeze([
  { id: "ignore-build-errors", re: /\bignoreBuildErrors\s*:\s*true\b/ },
  { id: "ignore-during-builds", re: /\bignoreDuringBuilds\s*:\s*true\b/ },
  { id: "skipped-test", re: /\b(?:it|test|describe)\.skip\s*\(|@pytest\.mark\.skip\b|#\[ignore\]|\bt\.Skip\s*\(/ },
]);

export const COMMENT_GATE_PATTERNS = Object.freeze([
  { id: "ts-ignore-or-nocheck", re: /@(?:ts-ignore|ts-nocheck)\b/ },
  { id: "eslint-or-biome-disable", re: /\b(?:eslint-disable|biome-ignore)\b/ },
  { id: "python-type-ignore", re: /#\s*type:\s*ignore\b/ },
]);

export const CODE_SECURITY_SINKS = Object.freeze([
  { id: "raw-html-injection", re: /\bdangerouslySetInnerHTML\b|\bv-html\s*=|\.innerHTML\s*=|\.outerHTML\s*=|\bdocument\.write\s*\(/ },
  { id: "dynamic-code-eval", re: /\beval\s*\(|\bnew\s+Function\s*\(/ },
  { id: "shell-exec-sink", re: /\bchild_process\b[^\n]*\bexec(?:Sync)?\s*\(|\bsubprocess\.[^\n]*shell\s*=\s*True\b|\bos\.system\s*\(/ },
  { id: "python-unsafe-deserialization", re: /\bpickle\.loads?\s*\(|\byaml\.load\s*\((?![^)]*SafeLoader)/ },
  { id: "tls-verification-disabled", re: /\bInsecureSkipVerify\s*:\s*true\b|\brejectUnauthorized\s*:\s*false\b|\bverify\s*=\s*False\b|\bNODE_TLS_REJECT_UNAUTHORIZED\s*=\s*['"]?0/ },
  { id: "electron-mobile-insecure-config", re: /\bnodeIntegration\s*:\s*true\b|\bcontextIsolation\s*:\s*false\b/ },
  { id: "polyglot-unsafe-deserialization", re: /\bnew\s+(?:ObjectInputStream|XMLDecoder|BinaryFormatter|NetDataContractSerializer)\s*\(|\bTypeNameHandling\.(?:All|Auto|Objects|Arrays)\b|\bMarshal\.load\s*\(/ },
  { id: "xxe-external-entities-enabled", re: /\bresolve_entities\s*=\s*True\b|\bLIBXML_NOENT\b|\bnew\s+XmlUrlResolver\s*\(/ },
  { id: "ssti-dynamic-template-compile", re: /\bTemplate\s*\(\s*(?:request|req)\.|->createTemplate\s*\(\s*\$|\b(?:[Ee][Jj][Ss]|[Pp]ug|[Hh]andlebars)\.compile\s*\(\s*req\.(?:body|query|params)\b/ },
  { id: "nosql-operator-or-where-injection", re: /\.(?:find|findOne|findOneAndUpdate|findOneAndDelete|updateMany|deleteMany)\s*\(\s*req\.(?:body|query)\b(?!\.)/ },
  { id: "mass-assignment-or-proto-pollution", re: /\bObject\.setPrototypeOf\s*\([^,\n]+,\s*req\./ },
  { id: "timing-unsafe-secret-comparison", re: /\b(?:expectedSig(?:nature)?|computedHmac|expectedHmac|webhookSig(?:nature)?|expectedDigest)\b[^\n;=!]{0,120}(?:===?|!==?)[^\n;]{0,120}(?:req|request)\.headers\b|\b(?:req|request)\.headers\b[^\n;=!]{0,120}(?:===?|!==?)[^\n;]{0,120}\b(?:expectedSig(?:nature)?|computedHmac|expectedHmac|webhookSig(?:nature)?|expectedDigest)\b/i },
]);

export const RAW_SECURITY_SINKS = Object.freeze([
  { id: "wildcard-cors", re: /Access-Control-Allow-Origin['"\s:,]+\*/ },
  { id: "sql-string-interpolation", re: /\b(?:query|execute|raw)\s*\(\s*`[^`]*\b(?:SELECT|INSERT|UPDATE|DELETE)\b[^`]*\$\{|\bfmt\.Sprintf\s*\(\s*["'][^"']*\b(?:SELECT|INSERT|UPDATE|DELETE)\b/i },
  { id: "float-currency-column", re: /\b(?:price|amount|total|balance|subtotal|tax|fee|cost|salary|currency|revenue|discount)[a-z0-9_]*\s+(?:FLOAT|DOUBLE(?:\s+PRECISION)?|REAL|Float)\b/i },
  { id: "electron-mobile-insecure-config", re: /android:usesCleartextTraffic\s*=\s*["']true["']|<key>NSAllowsArbitraryLoads<\/key>/i },
]);

export const CODE_SLOP_PATTERNS = Object.freeze([
  { id: "debug-statement", re: /\bconsole\.(?:log|debug)\s*\(|\bdebugger\s*;?|\bpdb\.set_trace\s*\(|\bbreakpoint\s*\(|\bdbg!\s*\(/, isConsoleLogCheck: true },
  { id: "browser-alert", re: /(?:^|[^.\w])(?:alert|confirm|prompt)\s*\(/ },
  { id: "rust-unimplemented-panic", re: /\b(?:todo|unimplemented)!\s*\(/, extOnly: ".rs" },
]);

export const NO_REGEX_SLOP_PATTERNS = Object.freeze([
  { id: "placeholder-copy", re: /\b(?:lorem\s+ipsum|dolor\s+sit\s+amet|under\s+construction|Create\s+Next\s+App|Vite\s+\+\s+React)\b/i, skipTestOrConfig: true },
  { id: "hardcoded-dev-endpoint-or-dummy-contact", re: /\b(?:http:\/\/localhost:\d+|http:\/\/127\.0\.0\.1:\d+|\+?1[-.\s]?555[-.\s]?01\d{2}|123-456-7890|08123456789\d*|admin@example\.com|test@example\.com)\b/i, skipTestOrConfig: true },
]);

export const COMMENT_TODO_RE = /\b(?:TODO|FIXME|HACK|XXX)\b\s*[:(\s]/;

export const UI_TRAP_PATTERNS = Object.freeze([
  { id: "100vw-scrollbar-trap", re: /\b100vw\b|\bw-screen\b/ },
  { id: "100vh-mobile-viewport-trap", re: /\b100vh\b|\bh-screen\b/, checkDvhFallback: true },
  { id: "overflow-x-hidden-bandaid", re: /overflow-x\s*:\s*hidden|\boverflow-x-hidden\b/ },
  { id: "css-important-override", re: /!\s*important\b/, checkReducedMotion: true },
  {
    id: "css-specificity-overlay-trap",
    re: /data-\[side=(?:right|left)\]:w-3\/4[^\n]*sm:max-w-|sm:max-w-[^\n]*data-\[side=(?:right|left)\]:w-3\/4|(?:^|[\s"'`])-mx-[46]\b[^\n]*-mb-[46]\b/,
  },
]);

export const GHA_UNTRUSTED_EXPR_RE =
  /\$\{\{\s*github\.event\.(?:issue|pull_request|comment|review|head_commit|commits|pages|workflow_run|discussion)\.[^}]+\}\}/;
export const GHA_USES_RE =
  /^\s*(?:-\s*)?uses:\s*["']?([A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+(?:\/[A-Za-z0-9_.-]+)?)@([^\s#'"]+)/;
export const GHA_SHA40_RE = /^[0-9a-f]{40}$/i;
export const TERRAFORM_INSECURE_RE =
  /\b(?:encrypted\s*=\s*false|storage_encrypted\s*=\s*false|publicly_accessible\s*=\s*true|acl\s*=\s*["']public-read(?:-write)?["'])\b/i;

// --- Pre-Bucket Secret Redaction Engine (CRITICAL P0 INVARIANT) ---

export const PLACEHOLDER_VALUE_RE =
  /^(?:|your[_-].*|change[_-]?me|replace[_-]?me|example[_-]?.*|placeholder.*|dummy.*|sample.*|test[_-]?(?:key|token|secret|pass(?:word)?)|redacted.*|<[^>]+>|\$\{[^}]+\}|\{\{[^}]+\}\}|x{4,}|\*{4,}|0{6,}|123456.*|password|secret|token|null|undefined|none|todo|fixme)$/i;

const AWS_DOC_EXAMPLE_KEY = ["AKIA", "IOSFODNN7EXAMPLE"].join("");
const STRUCTURED_LIVE_PREFIX_RE =
  /^(?:sk_live_|rk_live_|sk-(?:proj|svcacct|admin|ant|or-v1)-|AKIA|ASIA|gh[pousr]_|github_pat_|glpat-|do[po]?_v1_|cfut_|hvs\.|AGE-SECRET-KEY-1|whsec_|npm_|pypi-|shpat_|sbp_|AIza|SG\.|gsk_|hf_|xox[baprs]-)/i;
const WHOLE_PLACEHOLDER_BODY_RE =
  /^(?:your(?:[_-][a-z0-9]+)*|change[_-]?me(?:[_-][a-z0-9]+)*|replace[_-]?me(?:[_-][a-z0-9]+)*|placeholder(?:[_-][a-z0-9]+)*|dummy(?:[_-][a-z0-9]+)*|sample(?:[_-][a-z0-9]+)*|redacted(?:[_-][a-z0-9]+)*|x{4,}|\*{4,}|0{6,})$/i;

export function isPlaceholderSecretValue(value) {
  const trimmed = String(value || "").trim().replace(/^['"`]|['"`]$/g, "");
  if (!trimmed || trimmed === AWS_DOC_EXAMPLE_KEY) return true;
  if (PLACEHOLDER_VALUE_RE.test(trimmed) || /^(?:xxx+|yyy+|zzz+|\.\.\.|___+)$/i.test(trimmed)) return true;
  if (/^<.*>$/.test(trimmed) || /^\$\{.*\}$/.test(trimmed) || /^\{\{.*\}\}$/.test(trimmed)) return true;
  if (STRUCTURED_LIVE_PREFIX_RE.test(trimmed)) {
    const prefix = STRUCTURED_LIVE_PREFIX_RE.exec(trimmed)[0];
    return WHOLE_PLACEHOLDER_BODY_RE.test(trimmed.slice(prefix.length));
  }
  const hasMixedCaseAndDigit = /[A-Z]/.test(trimmed) && /[a-z]/.test(trimmed) && /[0-9]/.test(trimmed);
  if (hasMixedCaseAndDigit) return false;
  if (/\b(?:YOUR|CHANGE_ME|REPLACE_ME|PLACEHOLDER|REDACTED)\b/i.test(trimmed)) return true;
  return /^(?:[a-z0-9]+[_-])*(?:example|dummy)(?:[_-][a-z0-9]+)*$/i.test(trimmed);
}

function isDbUrlPlaceholder(user, pass) {
  return (
    isPlaceholderSecretValue(pass) ||
    (/^(?:user|postgres|test|dev|local)$/i.test(user) && /^(?:pass(?:word)?|test|postgres|secret|hidden|dummy)$/i.test(pass))
  );
}

const HEX_PRIVATE_KEY_NEGATIVE_SNAKE_RE =
  /(?:^|_|[^A-Za-z0-9])(?:slot|hash|tx_?hash|block_?hash|root|merkle|topic|digest|sha256|sha3|keccak(?:256)?|checksum|bytecode|selector|domain_?separator)(?:$|_|[^A-Za-z0-9])/i;
const HEX_PRIVATE_KEY_NEGATIVE_CAMEL_RE =
  /(?<=[a-z0-9])(?:Slot|Hash|TxHash|BlockHash|Root|Merkle|Topic|Digest|Sha256|Sha3|Keccak(?:256)?|Checksum|Bytecode|Selector|DomainSeparator)(?:$|_|[^A-Za-z0-9]|[A-Z])/;

// SHA-256 digests of lowercase 64-hex public constants (secp256k1 p/n/Gx/Gy & EIP-1967 slots).
const PUBLIC_CRYPTO_CONST_SHA256 = new Set([
  "6cf06cd693cc4ab8b3f2fd07529136e4947aba7370c18289c78ee9a2701e22b4",
  "172ad68e91f67f225bddad90cb9d9a0fb599e707d42276a3247de409c05206be",
  "3bbf994391228ab5ae370507fac1c6777b5bf2ec8db1a792c44e5b1a7ec3dbee",
  "22d81d40e931bec6221c44b83a25d9462620b485cf494dd0080bc2b6956c9dfd",
  "e49cead8d3ea86231353a8a58044e6adc212f7aa912453bbb6fc3f109eb42b8b",
  "f6de691bae2a65c02b1b05e52706309eab25692e92b24d9d868f819b3d1c8487",
]);

const HARDHAT_DEV_KEY0_SHA256 = "bc1a50966c9e6486bc4ebf880b51611a2a97fcb8e7a6976e9b81a9e3e8ca0e3c";

function skipQuotedSpan(s, start) {
  const q = s[start];
  let i = start + 1;
  while (i < s.length && s[i] !== q) i += s[i] === "\\" && i + 1 < s.length ? 2 : 1;
  return i < s.length && s[i] === q ? i + 1 : i;
}

function blankCommentsPreserveOffsets(line) {
  const s = String(line || "");
  let out = "";
  for (let i = 0; i < s.length; ) {
    const ch = s[i];
    if (ch === '"' || ch === "'" || ch === "`") {
      const end = skipQuotedSpan(s, i);
      out += s.slice(i, end);
      i = end;
    } else if ((ch === "/" && s[i + 1] === "/") || (ch === "#" && (i === 0 || /[\s;]/.test(s[i - 1])))) {
      return out + " ".repeat(s.length - i);
    } else if (ch === "/" && s[i + 1] === "*") {
      const close = s.indexOf("*/", i + 2);
      if (close === -1) return out + " ".repeat(s.length - i);
      out += " ".repeat(close + 2 - i);
      i = close + 2;
    } else {
      out += ch;
      i += 1;
    }
  }
  return out;
}

function isSuppressedHexPrivateKey(line, hexCandidate, isTestFile, lhsEndOffset = null) {
  const stripped = blankCommentsPreserveOffsets(line);
  const beforeHex = typeof lhsEndOffset === "number" && lhsEndOffset >= 0 ? stripped.slice(0, lhsEndOffset) : stripped;
  const currentStmt = beforeHex.split(";").pop() || "";
  if (HEX_PRIVATE_KEY_NEGATIVE_SNAKE_RE.test(currentStmt) || HEX_PRIVATE_KEY_NEGATIVE_CAMEL_RE.test(currentStmt)) return true;
  const hex64 = String(hexCandidate || "").replace(/^0x/i, "").toLowerCase();
  if (!/^[0-9a-f]{64}$/.test(hex64)) return false;
  if (/^([0-9a-f])\1{63}$/.test(hex64) || /^([0-9a-f]{2})\1{31}$/.test(hex64)) return true;
  const digest = crypto.createHash("sha256").update(hex64).digest("hex");
  return PUBLIC_CRYPTO_CONST_SHA256.has(digest) || Boolean(isTestFile && digest === HARDHAT_DEV_KEY0_SHA256);
}

function shannonEntropy(value) {
  const s = String(value || "");
  if (!s) return 0;
  const counts = new Map();
  for (const ch of s) counts.set(ch, (counts.get(ch) || 0) + 1);
  let entropy = 0;
  for (const count of counts.values()) {
    const p = count / s.length;
    entropy -= p * Math.log2(p);
  }
  return entropy;
}

const REGEX_META_IN_MATCH_RE = /\[0-9|\[A-Z|\[a-z|\{\d+(?:,\d*)?\}|\\[bBdDwWsS]|\(\?:|\.\+|\.\*|[\])]\+/;
const REGEX_SYNTAX_IN_SPAN_RE = /(?:\[\\s\\S\]|\[0-9|\[A-Z|\[a-z|\[\\d|\[\\w|\[\\s|\{\d+|\(\?:|\\[bBdDwWsSnrtS]|[\])]\+|\.\*|\.\+)/;
const REGEX_CTOR_PREFIX_RE =
  /(?:^|[^A-Za-z0-9_$.])(?:new\s+RegExp|RegExp|re\.(?:compile|match|search|fullmatch|findall)|regexp\.(?:Must)?Compile)\s*\($/;
const REGEX_PRECEDING_KW_FOR_SPAN = new Set(["return", "case", "throw", "in", "of", "typeof", "void", "delete", "match", "when"]);

function findRegexDefinitionSpans(line) {
  const s = String(line || "");
  const spans = [];
  let lastSig = "";
  for (let i = 0; i < s.length; ) {
    const ch = s[i];
    if (ch === "/" && s[i + 1] === "/") break;
    if (ch === "/" && s[i + 1] === "*") {
      const end = s.indexOf("*/", i + 2);
      if (end === -1) break;
      i = end + 2;
      continue;
    }
    if (ch === '"' || ch === "'" || ch === "`") {
      i = skipQuotedSpan(s, i);
      lastSig = "str";
      continue;
    }
    if (ch === "/" && s[i + 1] !== "/" && s[i + 1] !== "*" && (lastSig === "" || "(=,:;[!&|?+{}\n~".includes(lastSig) || lastSig === "kw" || lastSig === "=>")) {
      let j = i + 1;
      let inClass = false;
      let closed = false;
      while (j < s.length) {
        if (s[j] === "\\") { j += 2; continue; }
        if (s[j] === "[") inClass = true;
        else if (s[j] === "]") inClass = false;
        else if (s[j] === "/" && !inClass) { closed = true; break; }
        j += 1;
      }
      if (closed) {
        let end = j + 1;
        while (end < s.length && /[gimsuyd]/i.test(s[end])) end += 1;
        spans.push({ start: i, end, text: s.slice(i, end) });
        i = end;
        lastSig = "re";
        continue;
      }
      lastSig = "/";
      i += 1;
      continue;
    }
    if (ch === "=" && s[i + 1] === ">") { lastSig = "=>"; i += 2; continue; }
    if (ch === "(") {
      if (REGEX_CTOR_PREFIX_RE.test(s.slice(Math.max(0, i - 48), i + 1))) {
        let k = i + 1;
        let depth = 1;
        const arg1Start = k;
        let arg1End = -1;
        while (k < s.length && depth > 0) {
          const c = s[k];
          if (c === '"' || c === "'" || c === "`") { k = skipQuotedSpan(s, k); continue; }
          if (c === "(") depth += 1;
          else if (c === ")") { if (--depth === 0) { arg1End = k; break; } }
          else if (c === "," && depth === 1) { arg1End = k; break; }
          k += 1;
        }
        if (arg1End > arg1Start) spans.push({ start: arg1Start, end: arg1End, text: s.slice(arg1Start, arg1End) });
      }
      lastSig = "(";
      i += 1;
      continue;
    }
    if (!/\s/.test(ch)) {
      if (/[A-Za-z0-9_$]/.test(ch)) {
        const start = i;
        while (i + 1 < s.length && /[A-Za-z0-9_$]/.test(s[i + 1])) i += 1;
        lastSig = REGEX_PRECEDING_KW_FOR_SPAN.has(s.slice(start, i + 1)) ? "kw" : "id";
      } else {
        lastSig = ch;
      }
    }
    i += 1;
  }
  return spans;
}

function isRealSecretInsideRegexSpan(fullMatch, spec) {
  if (spec.isDbUrl || spec.isHexPrivateKey) return true;
  if (STRUCTURED_LIVE_PREFIX_RE.test(fullMatch)) {
    const prefix = STRUCTURED_LIVE_PREFIX_RE.exec(fullMatch)[0];
    const body = fullMatch.slice(prefix.length);
    return !(/^[a-z_-]+$/.test(body) || isMonotonicDummySequence(body) || isPlaceholderSecretValue(fullMatch));
  }
  return (
    fullMatch.length >= 20 &&
    shannonEntropy(fullMatch) >= 3.2 &&
    /[0-9]/.test(fullMatch) &&
    (/[a-z]/.test(fullMatch) || /[A-Z]/.test(fullMatch))
  );
}

function isRegexPatternDefinition(line, fullMatch = "", matchStart = -1, spec = {}, spans = null) {
  const s = String(line || "");
  const m = String(fullMatch || "");
  if (!m || matchStart < 0) return false;
  const activeSpans = spans || findRegexDefinitionSpans(s);
  const matchEnd = matchStart + m.length;
  const coveringSpan = activeSpans.find((sp) => matchStart >= sp.start && matchEnd <= sp.end);
  if (!coveringSpan || !REGEX_SYNTAX_IN_SPAN_RE.test(coveringSpan.text)) return false;
  if (spec.id === "private-key-pem" || /PRIVATE\s+KEY/.test(m)) return !/[A-Za-z0-9+/]{32,}={0,2}/.test(s);
  return REGEX_META_IN_MATCH_RE.test(m) ? true : !isRealSecretInsideRegexSpan(m, spec);
}

const LIVE_TOKEN_PREFIX_RE = /^(?:sk-(?:proj|svcacct|admin)-|(?:sk|rk)_live_)/i;
const CYCLIC_MONOTONIC_SOURCES = [
  "0123456789abcdef",
  "1234567890abcdef",
  "0123456789",
  "9876543210",
  "fedcba9876543210",
  "abcdefghijklmnopqrstuvwxyz",
];

function isMonotonicDummySequence(body) {
  const lower = String(body || "").toLowerCase();
  if (lower.length < 8) return false;
  return CYCLIC_MONOTONIC_SOURCES.some((base) => {
    const repeated = base.repeat(Math.ceil((lower.length + base.length) / base.length));
    return repeated.includes(lower);
  });
}

function isSyntheticTestDummy(value) {
  const raw = String(value || "").trim();
  if (!raw || LIVE_TOKEN_PREFIX_RE.test(raw)) return false;
  if (/example|supersecret|placeholder|dummy|fake|mock/i.test(raw)) return true;
  if (/^(?:sk-)?[a-z]+(?:[-_][a-z]+)*$/.test(raw)) return true;
  const body = raw.replace(/^sk-/i, "");
  if (isMonotonicDummySequence(body)) return true;
  if (shannonEntropy(body) < 2.8) return true;
  return false;
}

export function redactLineSecrets(rawLine, options = {}) {
  const { isEnvTemplate = false, isTestFile = false } = options;
  let redacted = rawLine;
  const matchedRules = [];
  const seenRules = new Set();

  for (const spec of SECRET_SPAN_PATTERNS) {
    const re = new RegExp(spec.re.source, spec.re.flags);
    let hitOnRule = false;
    let cachedSpans = null;
    const currentLine = redacted;

    redacted = currentLine.replace(re, (...args) => {
      const fullMatch = args[0];
      const matchOffset = typeof args[args.length - 2] === "number" ? args[args.length - 2] : args[args.length - 3];
      if (!spec.preserveMatchInRedacted) {
        if (!cachedSpans) cachedSpans = findRegexDefinitionSpans(currentLine);
        if (isRegexPatternDefinition(currentLine, fullMatch, matchOffset, spec, cachedSpans)) {
          return fullMatch;
        }
      }
      if (spec.isDbUrl) {
        const user = args[1] || "";
        const pass = args[2] || "";
        const hostPart = args[3] || "";
        if ((isEnvTemplate || isTestFile) && isDbUrlPlaceholder(user, pass)) return fullMatch;
        hitOnRule = true;
        const protoIdx = fullMatch.indexOf("://");
        const proto = protoIdx !== -1 ? fullMatch.slice(0, protoIdx + 3) : "";
        return `${proto}[REDACTED:${spec.id}]@${hostPart}`;
      }
      if (spec.isHexPrivateKey) {
        const quote = args[1] || "";
        const hexKey = args[2] || "";
        const lhsEndOffset = matchOffset + fullMatch.length - hexKey.length - quote.length;
        if (isSuppressedHexPrivateKey(currentLine, hexKey, isTestFile, lhsEndOffset)) return fullMatch;
        hitOnRule = true;
        const prefix = fullMatch.slice(0, fullMatch.length - hexKey.length - quote.length);
        return `${prefix}[REDACTED:${spec.id}]${quote}`;
      }
      if (spec.isAssignment) {
        const quote = args[1] || '"';
        const val = args[2] || "";
        if (isPlaceholderSecretValue(val)) return fullMatch;
        const lhsEndOffset = matchOffset + fullMatch.length - val.length - quote.length;
        if (/^(?:0x)?[0-9a-fA-F]{64}$/.test(val) && isSuppressedHexPrivateKey(currentLine, val, isTestFile, lhsEndOffset)) {
          return fullMatch;
        }
        if (isTestFile && isSyntheticTestDummy(val)) return fullMatch;
        hitOnRule = true;
        const eqIdx = fullMatch.search(/[:=]/);
        const prefix = eqIdx !== -1 ? fullMatch.slice(0, eqIdx + 1) : "";
        return `${prefix} ${quote}[REDACTED:${spec.id}]${quote}`;
      }
      if (spec.preserveMatchInRedacted) {
        hitOnRule = true;
        return fullMatch;
      }
      if (isPlaceholderSecretValue(fullMatch)) return fullMatch;
      if (isTestFile && spec.id === "openai-api-key" && isSyntheticTestDummy(fullMatch)) return fullMatch;
      hitOnRule = true;
      return `[REDACTED:${spec.id}]`;
    });

    if (hitOnRule && !seenRules.has(spec.id)) {
      seenRules.add(spec.id);
      matchedRules.push(spec.id);
    }
  }

  return { redactedLine: redacted, matchedRules, hasSecret: matchedRules.length > 0 };
}

export function sanitizeOutputDetail(text) {
  if (!text) return "";
  return redactLineSecrets(String(text)).redactedLine.replace(/\s+/g, " ").trim().slice(0, 140);
}

// --- Pure Stateless .gitignore / Glob Engine ---

function globPatternToRegex(pattern, anchored) {
  let reStr = anchored ? "^" : "(?:^|/)";
  for (let i = 0; i < pattern.length; ) {
    const ch = pattern[i];
    if (ch === "*") {
      if (pattern[i + 1] === "*") {
        if (pattern[i + 2] === "/") {
          reStr += "(?:.*/)?";
          i += 3;
        } else {
          reStr += ".*";
          i += 2;
        }
      } else {
        reStr += "[^/]*";
        i += 1;
      }
    } else if (ch === "?") {
      reStr += "[^/]";
      i += 1;
    } else if (ch === "[") {
      const close = pattern.indexOf("]", i + 1);
      if (close !== -1) {
        let inner = pattern.slice(i + 1, close);
        if (inner.startsWith("!")) inner = `^${inner.slice(1)}`;
        reStr += `[${inner}]`;
        i = close + 1;
      } else {
        reStr += "\\[";
        i += 1;
      }
    } else if ("\\^$.|+(){}".includes(ch)) {
      reStr += `\\${ch}`;
      i += 1;
    } else {
      reStr += ch;
      i += 1;
    }
  }
  return new RegExp(`${reStr}(?:/.*)?$`);
}

export function compileIgnoreRules(rawText, baseRel = "") {
  const rules = [];
  if (!rawText) return rules;
  for (const rawLine of rawText.split(/\r?\n/)) {
    let line = rawLine.replace(/(?<!\\)\s+$/, "");
    if (!line || line.startsWith("#")) continue;

    let negated = false;
    if (line.startsWith("!")) {
      negated = true;
      line = line.slice(1);
    } else if (line.startsWith("\\#") || line.startsWith("\\!")) {
      line = line.slice(1);
    }
    if (!line) continue;

    let dirOnly = false;
    if (line.endsWith("/")) {
      dirOnly = true;
      line = line.replace(/\/+$/, "");
    }
    if (!line) continue;

    const leadingSlash = line.startsWith("/");
    if (leadingSlash) line = line.slice(1);
    const anchored = leadingSlash || line.includes("/");

    rules.push({
      negated,
      dirOnly,
      baseRel: baseRel ? baseRel.replace(/\/+$/, "") : "",
      regex: globPatternToRegex(line, anchored),
    });
  }
  return rules;
}

export function isPathIgnored(relPosix, isDir, rules) {
  let ignored = false;
  for (const rule of rules) {
    let candidate = relPosix;
    if (rule.baseRel) {
      if (candidate === rule.baseRel || !candidate.startsWith(`${rule.baseRel}/`)) continue;
      candidate = candidate.slice(rule.baseRel.length + 1);
    }
    if (rule.dirOnly && !isDir) {
      const parts = candidate.split("/");
      for (let idx = 1; idx < parts.length; idx += 1) {
        if (rule.regex.test(parts.slice(0, idx).join("/"))) {
          ignored = !rule.negated;
          break;
        }
      }
      continue;
    }
    if (rule.regex.test(candidate)) ignored = !rule.negated;
  }
  return ignored;
}

// --- Pure Stateless Lexical Comment / String / Regex Stripping ---

const REGEX_PRECEDING_KEYWORDS = new Set([
  "return", "case", "throw", "in", "of", "typeof", "void", "delete",
]);

function isIdentCode(c) {
  return (c >= 65 && c <= 90) || (c >= 97 && c <= 122) || (c >= 48 && c <= 57) || c === 95 || c === 36;
}

export function stripJsLikeSource(content, ext) {
  const len = content.length;
  const codeChunks = [];
  const commentChunks = [];
  const noRegexChunks = [];
  const catchChunks = [];
  const allowRegex = /\.[cm]?[jt]sx?$|\.(vue|svelte|astro)$/.test(ext);

  let i = 0;
  let lastSig = "";

  while (i < len) {
    const ch = content[i];
    const next = content[i + 1];

    if (ch === "\n") {
      codeChunks.push("\n");
      commentChunks.push("\n");
      noRegexChunks.push("\n");
      catchChunks.push("\n");
      i += 1;
      continue;
    }

    if (ch === "/" && next === "/") {
      const nl = content.indexOf("\n", i + 2);
      const end = nl === -1 ? len : nl;
      const blank = " ".repeat(end - i);
      const slice = content.slice(i, end);
      codeChunks.push(blank);
      commentChunks.push(slice);
      noRegexChunks.push(slice);
      catchChunks.push(blank);
      i = end;
      continue;
    }

    if (ch === "/" && next === "*") {
      const close = content.indexOf("*/", i + 2);
      const end = close === -1 ? len : close + 2;
      const slice = content.slice(i, end);
      const blank = slice.includes("\n") ? slice.replace(/[^\n]/g, " ") : " ".repeat(end - i);
      codeChunks.push(blank);
      commentChunks.push(slice);
      noRegexChunks.push(slice);
      catchChunks.push(blank);
      i = end;
      continue;
    }

    if (ch === '"' || ch === "'" || ch === "`") {
      const quote = ch;
      const start = i;
      i += 1;
      while (i < len && content[i] !== quote) {
        if (content[i] === "\\" && i + 1 < len) {
          i += 2;
        } else if (content[i] === "\n") {
          i += 1;
          if (quote !== "`") break;
        } else {
          i += 1;
        }
      }
      if (i < len && content[i] === quote) i += 1;
      const slice = content.slice(start, i);
      const blank = slice.includes("\n") ? slice.replace(/[^\n]/g, " ") : " ".repeat(i - start);
      codeChunks.push(blank);
      commentChunks.push(blank);
      noRegexChunks.push(slice);
      catchChunks.push(blank);
      lastSig = "str";
      continue;
    }

    if (
      allowRegex &&
      ch === "/" &&
      next !== "/" &&
      next !== "*" &&
      (lastSig === "" || "(=,:;[!&|?+{}\n".includes(lastSig) || lastSig === "kw")
    ) {
      let j = i + 1;
      let inClass = false;
      let closed = false;
      while (j < len && content[j] !== "\n") {
        if (content[j] === "\\") {
          j += 2;
          continue;
        }
        if (content[j] === "[") inClass = true;
        else if (content[j] === "]") inClass = false;
        else if (content[j] === "/" && !inClass) {
          closed = true;
          break;
        }
        j += 1;
      }
      if (closed) {
        let end = j + 1;
        while (end < len) {
          const fc = content.charCodeAt(end);
          if ((fc >= 65 && fc <= 90) || (fc >= 97 && fc <= 122)) end += 1;
          else break;
        }
        const blank = " ".repeat(end - i);
        codeChunks.push(blank);
        commentChunks.push(blank);
        noRegexChunks.push(blank);
        catchChunks.push(blank);
        i = end;
        lastSig = "re";
        continue;
      }
    }

    const runStart = i;
    while (i < len) {
      const cc = content.charCodeAt(i);
      if (cc === 10 || cc === 34 || cc === 39 || cc === 96 || cc === 47) break;
      if (isIdentCode(cc)) {
        const idStart = i;
        i += 1;
        while (i < len && isIdentCode(content.charCodeAt(i))) i += 1;
        lastSig = REGEX_PRECEDING_KEYWORDS.has(content.slice(idStart, i)) ? "kw" : "id";
      } else {
        if (cc !== 32 && cc !== 9 && cc !== 13 && cc !== 12 && cc !== 11) {
          lastSig = content[i];
        }
        i += 1;
      }
    }
    if (i === runStart) {
      lastSig = ch;
      i += 1;
    }
    const slice = content.slice(runStart, i);
    codeChunks.push(slice);
    commentChunks.push(" ".repeat(i - runStart));
    noRegexChunks.push(slice);
    catchChunks.push(slice);
  }

  return {
    codeLines: codeChunks.join("").split(/\r?\n/),
    commentLines: commentChunks.join("").split(/\r?\n/),
    noRegexLines: noRegexChunks.join("").split(/\r?\n/),
    catchSearchText: catchChunks.join(""),
  };
}

export function stripHashCommentSource(content) {
  const rawLines = content.split(/\r?\n/);
  const codeLines = [];
  const commentLines = [];
  for (const line of rawLines) {
    let inS = false;
    let inD = false;
    let idx = -1;
    for (let i = 0; i < line.length; i += 1) {
      const ch = line[i];
      if (ch === "\\" && (inS || inD)) {
        i += 1;
        continue;
      }
      if (ch === "'" && !inD) inS = !inS;
      else if (ch === '"' && !inS) inD = !inD;
      else if (ch === "#" && !inS && !inD) {
        idx = i;
        break;
      }
    }
    codeLines.push(idx === -1 ? line : line.slice(0, idx));
    commentLines.push(idx === -1 ? "" : line.slice(idx));
  }
  return { codeLines, commentLines, noRegexLines: rawLines, catchSearchText: "" };
}

export function buildLineOffsets(content) {
  const offsets = [0];
  for (let i = 0; i < content.length; i += 1) {
    if (content[i] === "\n") offsets.push(i + 1);
  }
  return offsets;
}

export function indexToLineNumber(offsets, idx) {
  let lo = 0;
  let hi = offsets.length - 1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (offsets[mid] <= idx) lo = mid + 1;
    else hi = mid - 1;
  }
  return Math.max(1, hi + 1);
}

const SUPPRESSION_RE =
  /(?:\/\/|#|\/\*)\s*prodseal-ignore-next-line\s+([a-z0-9_,-]+|\*)\s+--\s+(.+?)(?:\s*\*\/)?\s*$/i;

export function parseSuppressionLine(line) {
  const m = SUPPRESSION_RE.exec(line);
  if (!m) return null;
  const rules = m[1].split(",").map((s) => s.trim()).filter(Boolean);
  const reason = m[2].trim();
  return rules.length && reason.length >= 3 ? { rules, reason } : null;
}

export function matchesSuppression(suppression, ruleId) {
  return Boolean(suppression && (suppression.rules.includes("*") || suppression.rules.includes(ruleId)));
}
