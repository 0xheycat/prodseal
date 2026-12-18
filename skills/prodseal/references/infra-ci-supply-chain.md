# Domain Playbook: Infrastructure, CI/CD, Containers, IaC & Supply Chain

Load this module whenever the repository contains `.github/workflows/*`, `Dockerfile*`, `docker-compose*`, Terraform (`*.tf`), Kubernetes/Helm manifests, GraphQL schemas/gateways, lockfiles, or production deployment/observability config.

---

## 1. GitHub Actions & CI/CD Supply-Chain Security (`OWASP A08:2021`)

- **Third-party Action pinning (`CWE-829` — P1):** Pin third-party `uses:` references to **full 40-character commit SHAs** with a version comment (e.g. `uses: actions/checkout@<40-char-sha> # v4.2.2`) rather than mutable branch tags (`@main`, `@master`) or unpinned major tags on privileged workflows.
- **Script injection via `${{ }}` interpolation (`CWE-78` — P0):** Never interpolate untrusted event context (`github.event.issue.title`, `github.event.issue.body`, `github.event.pull_request.title`, `github.event.pull_request.head.ref`, `github.event.comment.body`, `github.head_ref`) directly inside `run:` shell blocks. Bind them to an `env:` variable and quote `"$VAR"` in the shell command.
- **Least-privilege `GITHUB_TOKEN` permissions:** Declare an explicit top-level `permissions: read-all` or `permissions: {}` (or `contents: read`) and grant write scopes (`security-events: write`, `packages: write`, `id-token: write`) only on the single job that requires them.
- **`pull_request_target` isolation (`P0` if checking out PR head):** Never checkout and execute untrusted PR code inside a `pull_request_target` workflow that has access to repository secrets or write tokens.
- **Secret exposure in CI:** Never echo secrets, pass secrets as CLI flags visible in process lists, or upload `.env` / debug dumps as workflow artifacts.

---

## 2. Containers & Dockerfile Hardening (`OWASP A05:2021`)

- **Pinned base images:** Never deploy `FROM node:latest`, `FROM python:latest`, or floating unpinned tags in production Dockerfiles. Pin to a specific version and, for high-security services, an immutable digest (`FROM node:22.14-alpine@sha256:...`).
- **Non-root execution (`CWE-250` — P1):** Switch to a dedicated unprivileged user (`USER node` or `adduser -D app && USER app`) before `ENTRYPOINT`/`CMD`. Avoid `USER root` in final runtime stages.
- **Multi-stage builds & minimal surface:** Separate build/compile toolchains (`builder` stage) from the runtime stage (`distroless`, `alpine`, or slim base). Copy only compiled artifacts and production dependencies; include a thorough `.dockerignore` excluding `.git`, `.env*`, `node_modules`, tests, and local scratch files.
- **No baked secrets:** Never put API keys, tokens, or private keys in `ENV`, `ARG` persisted into final layers, or `COPY . .`. Use BuildKit secret mounts (`--mount=type=secret,...`) during build and runtime secret injection on deploy.
- **Runtime hardening:** Define `HEALTHCHECK` (or orchestrator readiness/liveness probes), set explicit memory/CPU limits in Compose/Kubernetes, drop unnecessary Linux capabilities (`cap_drop: [ALL]`), and use read-only root filesystems where feasible.

---

## 3. Terraform, IaC & Cloud Least-Privilege (`OWASP A05:2021`)

- **Network exposure (`P0` if open management/DB ports):** Flag security groups / firewall rules allowing `0.0.0.0/0` or `::/0` ingress on SSH (`22`), RDP (`3389`), databases (`5432`, `3306`, `27017`, `6379`), or internal admin ports.
- **Storage & encryption:** Require encryption at rest (`encrypted = true`, KMS keys) and TLS in transit on object buckets, block volumes, RDS/managed DBs, and queues. Block public bucket ACLs (`block_public_acls = true`, `restrict_public_buckets = true`) unless explicitly intended for public static assets.
- **IAM least privilege:** Flag wildcard IAM statements (`"Action": "*"`, `"Resource": "*"`, `AdministratorAccess`) on application roles, Lambda execution roles, and CI deploy roles. Prefer OIDC workload identity federation over long-lived static cloud access keys.
- **State & secret hygiene:** Store Terraform state in an encrypted, locked remote backend—never commit `*.tfstate`, `*.tfstate.backup`, or plaintext `*.tfvars` containing credentials. Mark secret variables `sensitive = true`.
- **Kubernetes hygiene (when manifests/Helm exist):** Disallow `privileged: true`, `allowPrivilegeEscalation: true`, `hostNetwork: true`, and `runAsRoot`; set `resources.requests` and `resources.limits`; mount service account tokens only where needed (`automountServiceAccountToken: false`).

---

## 4. Lockfiles, Dependency & Build Provenance Integrity (`OWASP A06:2021`, `A08:2021`)

- **Committed lockfiles & deterministic installs:** Every deployable app MUST commit its lockfile (`package-lock.json`, `pnpm-lock.yaml`, `yarn.lock`, `uv.lock`, `poetry.lock`, `Cargo.lock`, `go.sum`, `Gemfile.lock`) and install in CI/Docker with frozen flags (`npm ci`, `pnpm install --frozen-lockfile`, `uv sync --frozen`, `cargo build --locked`).
- **100% monorepo test execution & read-only lint:** Reconcile CI test commands against all discovered test files (`*.spec.*`, `*.test.*`, `*.test.mjs`, `*.csproj` tests) so workspace globs never silently skip suites; keep CI `lint` scripts read-only (never `--fix` or `--write`).
- **Brand & license provenance:** Verify `license`, `author`, and legal/docs files match the project's true ownership with no leftover upstream template identifiers.
- **Vulnerability & license gates:** Run ecosystem vulnerability scanners (`npm audit --omit=dev`, `pip-audit`, `govulncheck`, `cargo audit`, or OSV-Scanner) in CI; triage critical/high CVEs with upgrades or documented, time-boxed mitigations.
- **Publish & artifact provenance:** For published packages (npm, PyPI, GitHub Releases, container registries), enable trusted publishing / OIDC provenance (`npm publish --provenance`, SLSA attestations, cosign) and verify strict package allowlists (`npm pack --dry-run`) so secrets and tests never ship.
- **No unverified remote scripts:** Flag `curl ... | sh` / `wget ... | bash` in Dockerfiles, setup scripts, and CI steps without SHA-256 checksum verification.

---

## 5. GraphQL Gateway & API Edge Hardening

Apply whenever a GraphQL server, BFF, or API gateway is present:
- **Query depth & complexity limits (`CWE-400` — P1):** Enforce maximum query depth, alias/batching limits, and cost/complexity budgets so cyclic nested queries cannot trigger exponential CPU/DB DoS.
- **Production introspection & playground:** Disable GraphQL introspection and interactive playgrounds (GraphiQL/Sandbox) on unauthenticated production endpoints unless intentionally public.
- **Field-level authz & DataLoader batching:** Enforce authorization at resolver/field boundaries (not only root query level) and use per-request `DataLoader` instances (never shared across requests—prevents cross-user cache leaks).
- **Request size & persisted operations:** Cap HTTP body size and consider persisted queries/allowlisted operations for first-party web/mobile clients.

---

## 6. Secrets Lifecycle, Rotation & Production Observability

- **Secrets rotation, triage & blast radius:** Separate credentials across `dev`, `staging`, and `prod` environments; document rotation procedures; triage scanner outputs to separate PEM validator regexes and synthetic test placeholders from real leaked keys. If any live secret was committed or leaked in logs/CI, treat it as compromised (**P0**) and rotate/revoke immediately—deleting the line in a new commit does not erase git history.
- **Centralized observability:** Configure structured JSON logs (with PII/secret redaction filters), RED/USE metrics (rate, errors, duration, saturation), distributed trace correlation IDs, and error tracking (Sentry/OpenTelemetry) with source maps uploaded privately (never exposed publicly in production bundles unless intended).
- **Actionable alerting & backup verification:** Verify database automated backups/PITR are enabled and restore-tested; ensure alerts fire on sustained 5xx spikes, queue lag, disk/connection saturation, and failed cron/billing jobs without noisy alert fatigue.

---

## 7. SSR/Standalone Runtime Bundles, Reverse Proxies, Active Defense & Wiring Hygiene

- **SSR & standalone bundle isolation (Next.js `standalone`, Nitro/Nuxt, SvelteKit, Remix):**
  - Boot-test the packaged standalone output **outside the repository root** (e.g., copied into an isolated temp directory) to expose missing traced files, broken relative `process.cwd()` reads (templates, SQL migrations, fonts, `public/`), and missing native bindings before shipping.
  - Prune build-only or unused cross-platform ORM query engines from final container images, and verify middleware/proxy adapters only invoke APIs supported by the deployed runtime target (Node vs Edge).
- **Reverse-proxy & TLS interlocks (`TRUST_PROXY`, `Secure` cookies, HSTS):**
  - Pin trusted proxy hop counts (`TRUST_PROXY`) strictly to known ingress proxies—never honor arbitrary client-supplied `X-Forwarded-For` or `X-Forwarded-Proto` headers directly from the internet.
  - Align `Secure` session cookies and `Strict-Transport-Security` with TLS termination: prevent plain-HTTP LAN/preview deployments from silently dropping cookies or locking out local healthchecks, while enforcing `Secure` unconditionally in HTTPS production deployments behind proxies.
- **Proxy host normalization, request smuggling (`CL.TE` / `TE.CL`) & edge cache poisoning:**
  - Reject ambiguous requests carrying both `Content-Length` and `Transfer-Encoding` or duplicate `Host` headers at the ingress proxy, and normalize URL path traversal segments (`/admin/../public`, `/%2e%2e/`) before evaluating proxy ACLs so path-prefix auth cannot be bypassed.
  - Key edge/CDN caches strictly on normalized paths + allowlisted query parameters and strip unkeyed override headers (`X-Forwarded-Host`, `X-Original-URL`, `X-Rewrite-URL`) from untrusted clients.
- **Active-defense & auto-ban safety:**
  - Automated IP bans, WAF throttles, and fail2ban hooks MUST exclude loopback (`127.0.0.1`, `::1`), internal healthchecks, and operator recovery endpoints via immutable allowlists so attackers cannot spoof headers to self-DoS health probes or lock out admins.
  - Enforce bounded ban-map sizes and finite TTLs (preventing unbounded memory growth), validate IP syntax strictly (`net.isIP`) before passing to firewall actions, and execute firewall tools via argument arrays (`execFile` without shell interpolation).
- **Unpredictable temporary files (`CWE-377` — `predictable-temp-file-path`):** Never create or open hardcoded paths inside shared world-writable temp directories; generate exclusive directories with `fs.mkdtempSync(path.join(os.tmpdir(), "app-"))`, Python `tempfile.TemporaryDirectory()`, or Go `os.MkdirTemp` with `0700`/`0600` permissions to block symlink race attacks.
- **Docs, adapter & relative-link wiring verification:** Run CI verification ensuring relative markdown links in README/playbooks/runbooks resolve to real files in the repo, CLI/CI flags match actual scripts (e.g. single-pass `--sarif-out` / `--markdown-out` in `prodseal scan`), and compiled adapters remain drift-free (`prodseal doctor --check-drift`).

