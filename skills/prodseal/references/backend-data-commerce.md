# Domain Playbook: Backend APIs, Serverless, Databases & Commerce Integrity

Load this module whenever the project exposes HTTP/RPC/GraphQL endpoints, Server Actions, Edge/Serverless Functions, background workers, database queries, authentication, or financial/order flows.

Every major check below maps to **OWASP Top 10:2021** and CWE identifiers so findings align directly with `preflight-scan.mjs` and SARIF 2.1.0 outputs.

---

## 1. API, Route & Server-Action Security

- **Authentication & Resource-Level Authorization (`OWASP A01:2021` / `CWE-862`, `CWE-639` — P0 if bypassed):**
  - Enforce authentication AND resource-level ownership/tenant authorization (*IDOR check: does principal X own or have role access to resource Y?*) inside every mutating and private read handler—never rely on client UI hiding or middleware path-prefix assumptions alone.
  - **Framework trap:** Next.js Server Actions (`"use server"`), tRPC procedures, Remix/SvelteKit form actions, and webhook routes are public HTTP endpoints. Validate session, role, and input inside the action body itself.
  - Default-deny on admin/internal routes; verify multi-tenant queries always scope by authenticated `tenant_id` / `org_id` from server session state, never from a client-supplied header or body field.
- **Deterministic Boundary Validation (`OWASP A03:2021` / `CWE-20`):**
  - Validate request body, query params, headers, cookies, and path params with a strict schema (`Zod`, `Valibot`, `TypeBox`, `Pydantic`, Go struct validator, Bean Validation) before executing domain logic.
  - Explicitly allowlist writable fields on `PATCH`/`PUT` updates to prevent mass-assignment privilege escalation (e.g. client injecting `role: "admin"`, `isVerified: true`, `balance: 999999`).
  - **Zod v4 `.partial()` & `.refine()` trap:** In Zod v4, calling `.partial()` on a schema with `.default(...)` still injects defaults on omitted fields during `PATCH` (wiping arrays/rates to `[]`/`0`), and `.partial()` on `.refine()` throws at module load. Define explicit partial update schemas without `.default()` and assert `{}` parses to `{}` in contract tests.
  - **Atomic `PATCH` & retry endpoints:** Never simulate edits or retries via `DELETE` followed by `POST` or swallowed `404`s; expose dedicated atomic `PATCH` / retry routes.
- **Injection & Sink Hardening (`OWASP A03:2021` / `CWE-89`, `CWE-78`, `CWE-79`):**
  - Parameterize 100% of SQL, NoSQL, LDAP, and ORM raw queries—flag string concatenation or template literals inside SQL (`db.execute(\`... \${id}\`)`).
  - Avoid shell interpolation (`child_process.exec`, `subprocess(..., shell=True)`, `os.system`); use argument arrays (`execFile`/`spawn` with `shell: false`) and strict allowlists.
- **Transport, Headers, CORS, Rate Limiting & SSRF (`OWASP A05:2021`, `A10:2021` / `CWE-942`, `CWE-918`):**
  - Set `Strict-Transport-Security`, `X-Content-Type-Options: nosniff`, `X-Frame-Options` / CSP `frame-ancestors`, and `Referrer-Policy`.
  - Never combine wildcard CORS (`Access-Control-Allow-Origin: *`) or unvalidated reflected `Origin` headers with `Access-Control-Allow-Credentials: true`.
  - Enforce rate limiting (per-IP and per-account/key) on login, OTP/magic-link, password reset, signup, public forms, search, and expensive compute/AI endpoints.
  - Validate redirect targets against an allowlist of relative paths or trusted origins (prevent open redirects).
  - For outbound fetches using user-supplied URLs (webhooks, avatars, link previews, PDF renderers), block private/loopback/link-local/cloud-metadata IP ranges (`127.0.0.0/8`, `10.0.0.0/8`, `169.254.169.254`, `::1`, `fc00::/7`) after DNS resolution and disable unvalidated redirect hops (SSRF).
- **Cryptographic & Session Hygiene (`OWASP A02:2021`, `A07:2021`):**
  - Hash passwords with `Argon2id`, `scrypt`, or `bcrypt` (never MD5/SHA-1/unsalted SHA-256).
  - Set session cookies with `HttpOnly`, `Secure`, and `SameSite=Lax|Strict`; rotate session IDs on login/privilege change; enforce CSRF protection on cookie-authenticated mutations.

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
  - Verify cryptographic HMAC or asymmetric signatures for every payment/billing/identity webhook provider (**Stripe**, **Adyen**, **PayPal**, **Paddle**, **Razorpay**, **Midtrans**, **Xendit**, **LemonSqueezy**, **Clerk**, **GitHub**) against the **raw, unparsed request body bytes** using constant-time comparison (`crypto.timingSafeEqual`).
  - Enforce timestamp tolerance windows where provided (prevent replay attacks) and deduplicate processed `event_id` values in persistent storage (unique constraint) so webhook retries are strictly idempotent.

---

## 4. Operational Readiness, Timeouts & Observability (`OWASP A09:2021`)

- **Outbound I/O Resilience:** Every HTTP, database, queue, and RPC call must define explicit connect/request timeouts, bounded retries with exponential backoff + jitter (only on idempotent/transient `429`/`5xx` errors), and circuit breakers for degraded upstreams.
- **Structured Logging & Redaction (`CWE-532`):** Emit structured JSON logs with request correlation IDs, status codes, and latency. Strip passwords, session cookies, `Authorization` headers, API keys, PAN/CVV payment fields, and raw PII before logs leave the process.
- **Health, Compiled Boot & Graceful Shutdown:** Expose lightweight `/healthz` (liveness) and `/readyz` (upstream dependency check) endpoints without leaking internal hostnames/credentials. Add a compiled-artifact boot smoke check (`node dist/main.js` / NestJS DI container init) because `tsc` and mocked unit tests miss missing DI module imports and runtime schema-load crashes. Handle `SIGTERM`/`SIGINT` by stopping new accepts, draining in-flight requests, flushing telemetry, and closing DB/queue pools cleanly.
