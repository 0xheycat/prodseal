# Domain Playbook: Backend APIs, Serverless, Databases & Commerce Integrity

Load this module whenever the project exposes HTTP/RPC/GraphQL endpoints, Server Actions, Edge/Serverless Functions, background workers, database queries, authentication, or financial/order flows.

Every major check below maps to **OWASP Top 10:2021** and CWE identifiers so findings align directly with `preflight-scan.mjs` and SARIF 2.1.0 outputs.

---

## 1. API, Route & Server-Action Security

- **Authentication, 10-Variant BOLA/IDOR Sweep & BFLA Reconciliation (`OWASP A01:2021` / `OWASP API1/API3/API5:2023` / `CWE-862`, `CWE-639` — P0 if bypassed):**
  - Enforce authentication AND resource-level ownership/tenant authorization inside every mutating and private read handler—never rely on client UI hiding or middleware path-prefix assumptions alone.
  - **Framework trap:** Next.js Server Actions (`"use server"`), tRPC procedures, Remix/SvelteKit form actions, and webhook routes are public HTTP endpoints. Validate session, role, and input inside the action body itself.
  - **10-Variant BOLA / IDOR Sweep (audit all 10 across sibling handlers):**
    1. *Path ID swap* (`/orders/{id}`);
    2. *JSON body ID swap* (`{ accountId, targetUserId }`);
    3. *Batch / bulk / query list* (`?ids=a,b`, `POST /batch` missing per-item ownership filter);
    4. *GraphQL `node(id)` / nested resolvers* missing parent-tenant authorization;
    5. *Nested resource mismatch* (`/orgs/{orgA}/items/{itemB}` verifying `orgA` membership while querying `itemB` without `AND org_id = orgA`);
    6. *HTTP method swap* (`GET` guarded while `PUT`/`PATCH`/`DELETE`/`HEAD` skips ownership);
    7. *Legacy / shadow / mobile routes* (`/api/v1/*` vs `/v2/*`, `/internal/*`) lacking current authz middleware;
    8. *Async export / job / report routes* (`/exports/{jobId}/download`);
    9. *Spoofable identity headers* (`X-User-ID`, `X-Org-ID`, `X-Tenant-ID`) trusted over server session state;
    10. *Predictable / sequential IDs* without authorization checks (note: UUIDs alone never mitigate missing authz).
  - **BOPLA & DTO Leakage Diff:** Compare DB schemas against serialized API outputs (`SELECT *` / raw ORM returns leaking `passwordHash`, `mfaSecret`, `internalNotes`, flags) and write bindings (`mass-assignment-or-proto-pollution`: Rails `.permit!`, Laravel `$guarded = []`, Prisma `data: req.body`, `Object.setPrototypeOf(..., req.*)`). Use strict allowlisted input/output DTOs.
  - **BFLA Default-Deny Route Reconciliation:** Reconcile 100% of registered HTTP/RPC/Server Action routes against an explicit auth/role matrix so admin, staff, and internal endpoints fail closed by default.
- **Deterministic Boundary Validation (`OWASP A03:2021` / `CWE-20`):**
  - Validate request body, query params, headers, cookies, and path params with a strict schema (`Zod`, `Valibot`, `TypeBox`, `Pydantic`, Go struct validator, Bean Validation) before executing domain logic.
  - **Zod v4 `.partial()` & `.refine()` trap:** In Zod v4, calling `.partial()` on a schema with `.default(...)` still injects defaults on omitted fields during `PATCH` (wiping arrays/rates to `[]`/`0`), and `.partial()` on `.refine()` throws at module load. Define explicit partial update schemas without `.default()` and assert `{}` parses to `{}` in contract tests.
  - **Atomic `PATCH` & retry endpoints:** Never simulate edits or retries via `DELETE` followed by `POST` or swallowed `404`s; expose dedicated atomic `PATCH` / retry routes.
- **Polyglot Injection, Deserialization & Template Sinks (`OWASP A03:2021`, `A08:2021`):**
  - **SQL & NoSQL (`CWE-89`, `CWE-943`):** Parameterize 100% of SQL/ORM queries (`sql-string-interpolation`). Block Mongo `$where` operators and raw `req.body`/`req.query` object pass-throughs (`nosql-operator-or-where-injection`); guard HTTP Parameter Pollution (HPP) where `?id=1&id=2` coerces scalars into arrays.
  - **Shell & second-order injection (`CWE-78`):** Avoid `exec` / `shell=True` / `os.system`; use argument arrays (`execFile`/`spawn` with `shell: false`). Treat stored DB values as untrusted before passing them to downstream SQL, HTML templates, CSV exports (`=CMD|` formula prefix neutralization), or LLM prompts.
  - **Unsafe deserialization, XXE & SSTI (`CWE-502`, `CWE-611`, `CWE-1336`):** Reject `pickle`, unsafe `yaml.load()`, Java `ObjectInputStream`/`XMLDecoder`, C# `BinaryFormatter`/`TypeNameHandling`, PHP `unserialize($_GET|...)`, Ruby `Marshal.load()`, and `node-serialize` (`polyglot-unsafe-deserialization`). Disable DTDs & external XML entities (`xxe-external-entities-enabled`) and never dynamically compile user-controlled strings in Jinja/Mako/Twig/EJS/Pug/Handlebars (`ssti-dynamic-template-compile`).
- **Transport, CORS, Connect-Time SSRF, Rate Limits & WebSockets (`OWASP A05:2021`, `A10:2021`):**
  - Set `Strict-Transport-Security`, `X-Content-Type-Options: nosniff`, `X-Frame-Options` / CSP `frame-ancestors`, and `Referrer-Policy`.
  - Never combine wildcard CORS (`*`) or reflected `Origin` headers (`cors-credentials-origin-reflection`) with `Access-Control-Allow-Credentials: true`.
  - Enforce per-IP and per-account rate limits on login, OTP/magic-link, password reset, signup, public forms, search, and expensive AI/compute endpoints. Validate redirect targets against relative paths or an explicit trusted-origin allowlist.
  - **Connect-time IP-pinned SSRF (`CWE-918`):** Checking DNS once before `fetch()` leaves a DNS-rebinding TOCTOU window and redirect bypass. Pin resolved IPs at socket connect time (custom DNS lookup hook / `http.Agent` / egress proxy) blocking loopback, RFC1918, link-local (`169.254.0.0/16`), CGNAT (`100.64.0.0/10`), and IPv6 ULA / IPv4-mapped (`::ffff:127.0.0.1`), and disable HTTP redirects or re-validate every hop.
  - **WebSocket CSWSH hardening:** Verify strict `Origin` allowlists AND session/token auth during the HTTP `Upgrade` handshake, plus per-channel tenant authorization on every subscribed message.
- **7-Path Account Takeover (ATO), JWT, OAuth2/OIDC & Timing Safety (`OWASP A02:2021`, `A07:2021`):**
  - **Close all 7 ATO paths:** (1) never build password-reset/magic links from request `Host` / `X-Forwarded-Host` headers (pin canonical server origin); (2) prevent reset/invite token leakage via `Referer` (`POST`/fragment handoffs + `Referrer-Policy: no-referrer`); (3) cap OTP/MFA attempts & reject batch code arrays; (4) consume reset/verification tokens atomically on first use and revoke prior sessions; (5) require re-auth + verify new address before changing email/phone; (6) block OAuth pre-hijacking (require `email_verified === true` + explicit user confirmation before linking OAuth to existing accounts; validate `state`, PKCE `S256`, `nonce`, and exact `redirect_uri`); (7) rotate session IDs on login/privilege change (`HttpOnly`, `Secure`, `SameSite=Lax|Strict` + CSRF protection).
  - **JWT algorithm pinning (`jwt-weak-or-unverified`):** Pin explicit verification algorithms (e.g. `['EdDSA']` or `['RS256']`), reject `alg: "none"`, never mix asymmetric (`RS256`/`ES256`) and symmetric (`HS256`) algorithms in the same verifier, validate `iss`/`aud`/`exp`/`nbf`, and ignore untrusted `kid` path/SQL inputs or unallowlisted `jku`/`x5u`/`jwk` headers.
  - **Password & length-guarded constant-time comparison (`timing-unsafe-secret-comparison`, `php-loose-security-comparison`):** Hash passwords with `Argon2id`, `scrypt`, or `bcrypt`. Compare HMACs, webhook signatures, API keys, and reset tokens using equal-byte-length validation BEFORE `crypto.timingSafeEqual(a, b)` (mismatched lengths throw `RangeError` or leak length), and forbid loose PHP `==`/`!=` on security comparisons.
- **Concurrency/TOCTOU, HTTP/2 Single-Packet Races & Alternative-Entrypoint State Sync:** Defend against **HTTP/2 single-packet concurrent arrival** (20–100 parallel coupon, invite, OTP, quota, or rate-limit requests landing simultaneously in one TCP packet) that breaks check-then-increment guards. Replace read-then-write checks with atomic conditional updates (`UPDATE ... SET used = used + 1 WHERE code = $code AND used < limit`), Redis Lua/atomic `INCR`, or row locks (`SELECT ... FOR UPDATE`) / optimistic version predicates (`WHERE version = $v`) inside atomic transactions, and inventory every alternative entrypoint mutating shared state (webhooks, cron expirations, admin overrides, bulk imports, cancel/refund paths) so derived counters/quotas stay synced.
- **Compositional `A -> B -> C` Web & API Attack Chains:** Before grading open redirects, CORS issues, unkeyed proxy headers, shadow `/v1` routes, or SSRF in isolation, trace multi-step escalation paths (e.g., Open Redirect -> OAuth Code Theft -> ATO; Unpinned SSRF -> Metadata -> IAM RCE) using the chain matrix in [security-chains-and-ledger-invariants.md](./security-chains-and-ledger-invariants.md).

---

## 2. Database, Storage & Query Performance

- **N+1 Queries & Unbounded Reads:**
  - Flag loops executing per-row queries (`await db.query(...)` inside `for`/`map`/`forEach`). Batch with `IN (...)`, SQL `JOIN`, or DataLoader.
  - Enforce pagination (`cursor` or bounded `offset`) and a hard maximum `LIMIT` on every list endpoint—never `SELECT *` unbounded tables into memory.
- **Indexes & Access Policies (`OWASP A01:2021`):**
  - Verify foreign keys, frequent `WHERE` filter columns, `ORDER BY` columns, and tenant keys (`org_id`, `user_id`, `slug`, `status`, `created_at`) have matching single or composite indexes.
  - Audit Postgres/Supabase **Row-Level Security (RLS)** policies (`ENABLE ROW LEVEL SECURITY` + `USING` and `WITH CHECK` on `SELECT`/`INSERT`/`UPDATE`/`DELETE`) and **Firestore/Cloud Storage Security Rules** for missing tenant checks, `create` vs `update` bypasses, or accidental public write/read wildcards.
- **Serverless Connection Pooling & Transactions:**
  - Use serverless-safe connection pooling (PgBouncer, Neon/Hyperdrive/RDS Proxy, HTTP/WebSocket poolers) in Lambda, Vercel/Netlify Functions, and Edge Workers so traffic spikes never exhaust database connections.
  - Wrap multi-step state transitions in atomic transactions (`BEGIN ... COMMIT` / `db.transaction`) with explicit isolation where contention exists.
- **File Uploads (`OWASP A04:2021` / `CWE-434`):**
  - Validate file content via magic bytes/MIME inspection (never file extension or `Content-Type` header alone), enforce max byte size, generate random server-side storage keys (prevent path traversal/overwrites), and serve untrusted user uploads from an isolated asset domain or with `Content-Disposition: attachment` and `X-Content-Type-Options: nosniff`.
  - Ensure all runtime upload directories (`uploads/`) are excluded in `.gitignore` and never committed to source control.

---

## 3. Commerce, Billing, Wallet & Ledger Integrity

Apply whenever the project handles prices, carts, discounts, subscriptions, credits/tokens, payouts, or orders.

- **Zero Client-Trusted Pricing (`OWASP A04:2021` — P0 if violated):**
  - Never accept unit price, subtotal, discount amount, tax, shipping fee, currency, or credit cost from client request payloads. Recompute every total server-side from authoritative database catalog, tax, and promo records at checkout creation time.
  - **4-Layer Pricing & 100% Voucher Parity:** For promos, taxes, service charges, delivery fees, and 100% zero-total vouchers/coupons, trace all 4 layers in lockstep: Schema/DTO -> Server Pricing Engine -> Client Cart/Checkout Preview -> Receipts/Exports.
- **Exact Money Math (P0/P1 if floating-point):**
  - Never use IEEE-754 floating-point math (`0.1 + 0.2`) or SQL `FLOAT`/`DOUBLE`/`REAL` columns for currency, balances, ledger entries, or taxes.
  - Store and compute monetary values in **integer minor units** (e.g. cents, pence, sen, or zero-decimal minor units for JPY/KRW/IDR using safe integers or `BigInt`, paired with ISO-4217 currency code) OR exact fixed-point **`Decimal`** (`NUMERIC(18,4)` / `DECIMAL` in SQL; `decimal.js`, Python `decimal.Decimal`, Go `shopspring/decimal`, Java `BigDecimal`).
  - Document rounding mode (e.g. half-even / banker's rounding or jurisdiction-mandated tax rounding) explicitly in deterministic code.
- **Idempotency & Concurrency Safety:**
  - Require client-supplied or deterministically derived **idempotency keys** stored with unique DB constraints on order creation, payment capture, refund, credit deduction, and payout endpoints.
  - Prevent negative stock or double-spend races under concurrent requests using atomic conditional updates (`UPDATE products SET stock = stock - $qty WHERE id = $id AND stock >= $qty RETURNING stock`) or row-level locks (`SELECT ... FOR UPDATE`) inside a transaction.
  - Model wallets/credits as an append-only immutable ledger (`credit`/`debit` entries + balance invariant check) rather than blind overwrites.
- **Webhook Authenticity & Replay Safety (`OWASP A08:2021` / `CWE-345` — P0 if unverified):**
  - Verify cryptographic HMAC or asymmetric signatures for every payment/billing/identity webhook provider (**Stripe**, **Adyen**, **PayPal**, **Paddle**, **Razorpay**, **Midtrans**, **Xendit**, **LemonSqueezy**, **Clerk**, **GitHub**) against the **raw, unparsed request body bytes** using length-guarded constant-time comparison (`a.length === b.length && crypto.timingSafeEqual(a, b)`).
  - Enforce timestamp tolerance windows where provided (prevent replay attacks) and deduplicate processed `event_id` values in persistent storage (unique constraint) so webhook retries are strictly idempotent. For high-value multi-party ledgers, on-chain/fiat bridges, and directional rounding rules, also apply [security-chains-and-ledger-invariants.md](./security-chains-and-ledger-invariants.md).

---

## 4. Operational Readiness, Timeouts & Observability (`OWASP A09:2021`)

- **Outbound I/O Resilience:** Every HTTP, database, queue, and RPC call must define explicit connect/request timeouts, bounded retries with exponential backoff + jitter (only on idempotent/transient `429`/`5xx` errors), and circuit breakers for degraded upstreams.
- **Structured Logging & Redaction (`CWE-532`):** Emit structured JSON logs with request correlation IDs, status codes, and latency. Strip passwords, session cookies, `Authorization` headers, API keys, PAN/CVV payment fields, and raw PII before logs leave the process.
- **Health, Compiled Boot & Graceful Shutdown:** Expose lightweight `/healthz` (liveness) and `/readyz` (upstream dependency check) endpoints without leaking internal hostnames/credentials. Add a compiled-artifact boot smoke check (`node dist/main.js` / NestJS DI container init) because `tsc` and mocked unit tests miss missing DI module imports and runtime schema-load crashes. Handle `SIGTERM`/`SIGINT` by stopping new accepts, draining in-flight requests, flushing telemetry, and closing DB/queue pools cleanly.
