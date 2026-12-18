# Domain Playbook: Security Chains, Web3 & Cryptographic/Fiat Ledger Invariants

Load this module whenever auditing **Web3 / smart-contract ecosystems** (EVM `.sol`/`.vy`, Rust/Account-Model VMs such as Anchor/CosmWasm/NEAR `.rs`, Move `.move`), **Web3 frontends, backends, indexers, relayers, and RPC integrations**, **multi-party auth/identity workflows**, or **high-value payment, wallet, and custodial/fiat ledger engines**.

All invariants below are **stack- and chain-agnostic**: verify them identically across on-chain bytecode/source, off-chain settlement engines, database ledgers, and client signing flows.

---

## 1. Ten Universal Financial, Cryptographic & Ledger Invariants

### Invariant 1: Value Conservation & Internal-vs-External Balance Isolation
Total liabilities, shares, and entitlements tracked by the ledger must never exceed verified backing assets (`sum(credits) - sum(debits) == trackedBacking`).
- **Share inflation & first-depositor / donation attacks:** If share minting relies on raw external balance (`token.balanceOf(vault)` / `address(this).balance` / SPL or Move vault balance), an attacker can front-run or seed minimal initial liquidity and donate assets directly to inflate share price, rounding subsequent depositors' shares down to `0`.
  - **Defense:** Maintain explicit **internal balance tracking** decoupled from raw balance queries, burn dead initial shares on pool creation, or apply **virtual share/asset offsets** in conversion math.
- **Balance-delta payment-proof spoofing & multiset duplicates:** Never verify a payment/repayment solely by checking whether an output account's balance increased without attributing the transfer exclusively to the current caller/instruction—concurrent transfers, self-transfers, or flash callbacks can satisfy the delta twice. Reject user-supplied account/UTXO/item lists containing duplicate IDs or addresses (`[vaultA, vaultA]`).
- **Fee-on-transfer, rebasing & multi-entry ledger parity:** Measure exact received delta (`after - before`) across untrusted token transfer boundaries, reject or explicitly wrap rebasing/deflationary assets where unsupported, and enforce balanced double-entry accounting in fiat/custodial databases with `CHECK` constraints blocking negative unbacked balances.

### Invariant 2: Directional Rounding Favoring Solvency
Rounding remainder must **always** remain with the protocol, vault, or clearing house—never accumulate in favor of callers across repeated operations.
- **Asymmetric rounding rule:**
  - Round **`DOWN` (floor)** on assets, shares, collateral credit, or rewards **leaving** the protocol to users.
  - Round **`UP` (ceil)** on debt owed, share cost to mint, required collateral, or protocol fees **entering** the protocol.
  - Audit every `deposit`, `mint`, `withdraw`, `redeem`, `borrow`, `repay`, and `claim` path: confirm a user cannot loop tiny deposits/withdrawals or `1-unit` repays to extract rounding dust or wipe debt (`0` cost).
- **Wide-intermediate multiply-before-divide:** Multiply numerators before dividing using wide integer/fixed-point arithmetic (`uint256`/`uint512`, `u128`/`u256`, `BigInt`, `Decimal`) so intermediate precision is never truncated before division and multiplications never overflow silently.
- **Heterogeneous decimals & unit parity:** Normalize token/currency decimals explicitly (`6` vs `8` vs `18` decimals; ISO-4217 `0`/`2`/`3`-decimal fiat minor units) before mixing prices, quantities, or fees. Never add, subtract, or compare **share units** directly with **underlying asset units**.

### Invariant 3: Oracle Freshness, Manipulation Resistance & Bounded Risk Caps
Valuation inputs used for borrowing, minting, settlement, or liquidation must be immune to single-transaction or single-block distortion.
- **Reject single-block spot pool ratios:** Never price collateral, LP tokens, or redemptions directly from spot DEX reserves (`getReserves`, spot AMM tick, single-slot orderbook mid) manipulable within one transaction or block via flash capital. Use manipulation-resistant TWAPs with sufficient liquidity depth/duration, multi-source medianized feeds, or domain-separated signed off-chain attestations.
- **Mandatory 5-check oracle validation gate:**
  1. **Staleness heartbeat:** Reject prices whose `updatedAt` / publish timestamp exceeds the asset's bounded TTL.
  2. **Positive & high-confidence price:** Enforce `price > 0` and verify confidence interval / bid-ask deviation width stays within maximum basis-point bounds.
  3. **Round completeness:** Verify finalized/answered round parity (`answeredInRound >= roundId` or chain-equivalent finalized round check) and non-zero round timestamps.
  4. **Sequencer / network uptime grace period:** On rollups/L2s or partitioned chains, verify sequencer liveness AND enforce a post-recovery grace window before allowing liquidations after downtime.
  5. **Deterministic halt fallback:** Fail closed (pause borrows/liquidations or fall back to an independent verified secondary oracle) when any gate fails—never substitute `0` or stale cached prices silently.
- **Bounded & timelocked risk-cap updates:** Put oracle source swaps, liquidation threshold reductions, LTV bumps, and supply/borrow cap increases behind multisig + timelock with bounded step deltas so sudden config changes cannot trigger instant bad debt or unfair mass liquidations.

### Invariant 4: Cryptographic Domain Separation, Atomic Nonce & Replay Immunity
Every off-chain approval, permit, bridge attestation, webhook authorization, or meta-transaction must bind tightly to one exact action, chain/environment, target, and execution window.
- **Full domain separation:** Bind signatures to **protocol name + protocol version + dynamic chain/environment ID** (queried dynamically at verification time so chain forks/clones cannot replay signatures) **+ verifying contract/program/service address + explicit intent/action type**.
- **Atomic nonce consumption before effects:** Use monotonic per-signer nonces or single-use cryptographic nonces/nullifiers and **mark/increment the nonce BEFORE executing external calls or value transfers** so a signature cannot be replayed across re-entrant callbacks, sibling handlers, or parallel threads.
- **Expiry, malleability & wallet-type distinction:**
  - Require finite signature deadlines (`block.timestamp <= deadline` / `now <= exp`).
  - Reject malleable ECDSA signatures by pinning canonical low-`s` values (`s <= secp256k1n / 2`) and canonical recovery IDs (`v in {27, 28}` or normalized bit).
  - Explicitly distinguish raw EOA/Ed25519 signature checks from smart-contract wallet verification (e.g., ERC-1271 / account-abstraction validators) and Account-VM program-derived authorities (PDAs / Move signer capabilities).

### Invariant 5: Atomicity, Shared-State Reentrancy & Post-Action Solvency
State transitions across multi-step interactions must preserve invariants at every observable boundary, including mid-execution callbacks.
- **CEI + shared-state reentrancy locks:** Follow Checks-Effects-Interactions (CEI) strictly and guard shared state with locks covering **all four vectors**:
  1. *Same-function reentrancy* (external call before balance/nonce update).
  2. *Cross-function reentrancy* (callback hits a sibling `withdraw`/`borrow`/`claim` sharing stale state).
  3. *Cross-contract / CPI / transfer-hook reentrancy* (ERC-777/1155/token hooks, Solana CPI re-invocation, Move/CosmWasm dispatch).
  4. *Read-only / view reentrancy* (external protocol reads stale `getPricePerShare()` or virtual reserve during an unguarded mid-withdrawal callback; emit lock check or update accounting before transfer).
- **Mandatory post-action solvency (`isHealthy()`) across ALL paths:** Every operation that removes collateral, transfers debt shares, burns backing tokens, or alters position weights—not just `borrow()`—MUST assert post-action account health (`collateralValue * threshold >= debtValue`) before returning.
- **VM/compiler semantics & runtime CVEs:** Audit against known compiler/runtime traps: arithmetic `unchecked` / wrapping overflow, EVM storage collision or uninitialized pointers, Account-VM account resurrection / missing zero-lamport close, and Move unintended `copy` or `drop` abilities on value/capability structs.

### Invariant 6: Time-Weighting vs Zero-Duration Flash Capital & Permissionless Entrypoints
Economic weight and reward accrual must require real elapsed time; permissionless maintenance functions must resist griefing.
- **Zero-duration flash immunity ($dt = 0 \implies 0$):** Governance voting power, fee-tier boosts, and staking/liquidity rewards must accrue strictly across elapsed blocks/seconds (`dt > 0`) via prior-block checkpoints (`getPastVotes`) or time-weighted cumulative integrals. Never snapshot current balance and reward/vote in the same transaction or block.
- **Griefing & DoS safety on permissionless entrypoints:**
  - Never allow a reverting recipient or blocked token transfer to stall batch distributions, liquidations, or settlement queues (**push -> pull** withdrawal pattern).
  - Ensure liquidations remain profitable or processable on dust positions (or allow full position close without hitting minimum-remaining-debt traps) so unliquidatable dust cannot socialize bad debt.
  - Bound loop iterations over user-growable arrays (`users[]`, `positions[]`) using pagination or O(1) accumulator math to avoid block-gas / compute-unit / HTTP-timeout DoS.

### Invariant 7: Caller-Committed Slippage, Real Deadlines & Private-Orderflow Fail-Closed Execution
Execution paths exposed to public ordering or MEV must enforce caller-signed price and time limits.
- **Caller-committed slippage bounds:** Never derive `minAmountOut` on-chain from the current pool spot price right before executing a swap—an attacker sandwiching the tx shifts the spot price so the on-chain "protection" passes at a catastrophic loss. Require off-chain/caller-committed `minOut`, max `amountIn`, or explicit oracle-deviation guard.
- **Real transaction deadlines:** Reject sentinel or self-referential deadlines (`deadline = block.timestamp`, `deadline = type(uint256).max`, or far-future defaults) injected inside wrapper functions; require a caller-supplied expiry validated against execution time.
- **Private-orderflow fail-closed execution:** Relayers, bots, and custody backends submitting MEV-sensitive liquidations, swaps, or treasury rebalances through private relays/builders MUST fail closed on relay rejection or timeout—never silently fall back to public mempool broadcast.

### Invariant 8: Complete Authority/Account-Graph Binding & Out-of-Band Spend Governors
Privilege boundaries must close every initialization, upgrade, authority-derivation, and operational spend escape hatch.
- **EVM (`.sol` / `.vy`):** Call `_disableInitializers()` in upgradeable implementation constructors, reserve storage `__gap` slots in base contracts, prohibit `tx.origin` for auth (`ledger-or-contract-safety-trap`), restrict `delegatecall` to immutable trusted libraries, and audit cross-chain/L1-L2 sender aliasing.
- **Rust / Account-Model VMs (Anchor / CosmWasm / NEAR `.rs`):** Verify **every** account passed into an instruction binds: (a) `is_signer` for authorities, (b) `owner == expected_program_id`, (c) canonical PDA seeds + canonical bump check, (d) explicit account type discriminator (prevent account-type confusion), (e) writable/rent-exemption checks, and (f) strict validation of all `remaining_accounts` and CPI target program IDs (prevent arbitrary CPI program spoofing).
- **Move (`.move`):** Ensure privileged capabilities (`AdminCap`, `TreasuryCap`, `UpgradeCap`) lack accidental `public` transfer/leak paths or `copy`/`drop` abilities, bind generic type parameters `T` via witness/allowlist checks, and constrain shared-object mutation entrypoints.
- **Governance & code-enforced pre-broadcast spend governors:** Protect upgrade/parameter/treasury keys behind multisig + timelock + bounded parameter caps. In automated treasury, custodial, or agentic signing services, enforce an out-of-band **code-level spend governor** (`maxAmountPerTx`, `maxSpendPerWindow`, `maxTxRate`, destination allowlist) AND an **unbypassable `HALT` circuit-breaker** that neither API inputs nor LLM/agent prompts can override.

### Invariant 9: Signer Isolation, Blind-Signing Defense & Multi-RPC Quorum
Private key custody, transaction construction, and chain-state observation must be isolated across trust zones.
- **Strict key isolation (`holds_keys = false`):** Ingestion workers, webhook handlers, web APIs, and AI agent planners must run with `holds_keys = false` and zero filesystem, env, or KMS access to signing material. Only a minimal, policy-gated signer boundary may touch encrypted KMS/HSM/MPC keys.
- **Blind-signing defense:**
  - Approve exact required token allowances rather than unlimited `MAX_UINT` grants by default.
  - Before signing any typed payload or transaction, decode and verify EIP-712/structured domain separator, target contract/implementation hash, decoded calldata selector + arguments, and run a **pre-execution simulation** asserting expected balance deltas (`>= minOut`) and zero unexpected approval/ownership changes.
- **Multi-provider RPC quorum:** Never rely on a single third-party RPC endpoint for high-value balance reads, deposit/oracle verification, or tx inclusion checks. Require **quorum agreement across `>= 2` independent RPC providers** (or cryptographic block-header/state-proof verification) to detect stale, forked, or compromised RPC nodes.

### Invariant 10: Off-Chain <-> On-Chain Finality, Reorg Rollback & Receipt Verification
Bridges, indexers, custodial ledgers, and payment processors connecting off-chain state to chain execution must handle non-finality, reorgs, and spoofed logs.
- **Finalized depth & automated reorg rollback:** Never credit high-value deposits, mint wrapped assets, or release fiat payouts on `0-conf` or unfinalized head blocks. Track block `parentHash` continuity against canonical finalized checkpoints and run deterministic **reorg rollback/reversal logic** (holding pending credits until finality or quarantining affected balances if an orphan occurs).
- **Idempotent ingestion & strict receipt verification:**
  - Deduplicate ingested chain events with a persistent unique constraint on **`(chain_id, tx_hash, log_index)`** (or equivalent slot + instruction index).
  - Verify receipts rigorously: assert `tx.status == success`, **verify BOTH the event signature/topic AND the canonical emitter contract/program address** (attackers can emit identically formatted `Transfer` logs from malicious contracts!), and enforce strict amount/recipient matching.
- **Atomic per-signer nonce serialization & clock drift:** Serialize outbound transaction nonces per signer address in durable transactional storage (with explicit stuck-tx replacement / fee-bump recovery so one stalled tx never blocks the queue or duplicates spends), and guard against wall-clock vs block-timestamp skew on deadlines and lock expiries.

---

## 2. Compositional `A -> B -> C` Attack-Chain Matrix & AI Hacking-Agent Defenses

### Lethal Multi-Step `A -> B -> C` Escalation Chains
Individual `P2`/`P3` weaknesses often combine into `P0` account takeovers, remote compromises, or treasury drains. Always test compositional paths before finalizing severity:

| Step A (Primitive) | Step B (Pivot / Amplifier) | Step C (Terminal Impact) | Canonical Structural Defense |
| :--- | :--- | :--- | :--- |
| **Open Redirect** (`?next=https://...`) | **OAuth2 / Magic-Link Flow** preserving redirect or referrer | **Authorization Code / Session Token Theft -> Full ATO** | Relative-path or exact origin allowlist on redirects + exact registered OAuth `redirect_uri` + `Referrer-Policy: no-referrer` |
| **Unpinned SSRF** (webhook, avatar, PDF fetcher) | **Cloud Metadata (`169.254.169.254`) or Internal Admin Port** | **IAM Role Credential Exfil -> Cloud Takeover / RCE** | Connect-time IP pinning blocking loopback/RFC1918/link-local/ULA + IMDSv2 + disable redirects or re-validate every hop |
| **Stored / DOM XSS** (markdown, SVG, template) | **Missing `HttpOnly` Cookie or Permissive CSP** | **Session Hijack / CSRF Bypass / Privileged Admin Action** | Context-safe encoding/sanitization (DOMPurify), `HttpOnly` + `Secure` + `SameSite`, strict script nonce CSP |
| **Indirect Prompt Injection** (PR comment, RAG chunk, MCP output) | **Excessive Tool Agency / Unfiltered Markdown Render** | **Silent Data Exfil (`img-src` beacon / SSRF) or Repo/Env Tampering** | External text treated strictly as data; `holds_keys = false`; deterministic tool arg allowlists; `FROZEN_PATHS` self-edit deny-list; strict `img-src` CSP |
| **CORS Reflected `Origin`** + **`credentials: true`** | **Victim visits third-party page while logged in** | **Cross-Origin Authenticated PII, Token & API Key Theft** | Explicit static/validated origin allowlist (never echo arbitrary `Origin`); separate public uncredentialed endpoints from auth routes |
| **Shadow `/v1` Route or HTTP Method Swap** (`PUT`/`PATCH`) | **Missing Tenant/Ownership Check (BOLA/IDOR Write)** | **Cross-Tenant Overwrite -> Role Escalation / Admin ATO** | Default-deny central route middleware + mandatory handler/DB-level `tenant_id` & ownership predicates across every route and method |
| **First-Depositor Donation / Spot-Oracle Skew** | **Missing Post-Action Health Check or Unchecked CPI** | **Bad-Debt Minting -> Vault / Protocol Insolvency** | Internal balance accounting + virtual offsets, 5-check TWAP/median oracle gate, CEI + mutex, post-action `isHealthy()` on all collateral paths |

### Modern Autonomous AI Hacking-Agent Defense Matrix
Autonomous offensive security agents rapidly chain weaknesses that manual checklists overlook. Harden codebases specifically against how automated agents probe:

| Autonomous Agent Tactic | What the Agent Probes Across the Codebase | Required Structural Defense |
| :--- | :--- | :--- |
| **Cross-Route Differential Sweeping** | Compares auth/validation across `/v1` vs `/v2`, `GET` vs `PATCH`/`DELETE`, REST vs GraphQL vs Server Actions to locate unguarded sibling handlers. | Enforce single canonical authz/validation helper at the trust boundary and reconcile 100% of registered routes against a default-deny BFLA matrix. |
| **Multi-Primitive Chain Synthesis** | Chains standalone hygiene flaws (open redirect + CORS + token in URL + verbose error IDs) into automated end-to-end ATO/exfil POCs. | Eliminate pivot primitives systematically (strict redirect allowlists, zero reflected CORS with credentials, opaque/authz-checked IDs, generic errors). |
| **Boundary & Precision Fuzzing** | Sends `0`, `-0`, `-1`, `MAX_INT`, duplicate account arrays, fractional dust loops, and concurrent requests to break rounding, quotas, or state machines. | Enforce schema min/max bounds, directional rounding favoring solvency, multiset dedupe, and atomic SQL/ledger conditional updates (`WHERE stock >= $qty`). |
| **Prompt & Tool-Boundary Pivoting** | Embeds hidden instructions inside tickets, PR descriptions, RAG docs, or MCP responses to coerce tool calls or leak system-prompt secrets via encoding. | Never place secrets in LLM prompts (`holds_keys = false`); quarantine external tools/skills by digest; lock `FROZEN_PATHS`; enforce deterministic host-side policy gates. |
| **Async Race & Reentrancy Probing** | Fires parallel checkout/redeem/callback requests or re-entrant token hooks during mid-flight balance/health reads to trigger double-spends or view reentrancy. | Apply CEI + shared-state mutexes (including read-only views), persistent idempotency keys, serialized DB transactions, and single-use atomic nonces consumed before effects. |
