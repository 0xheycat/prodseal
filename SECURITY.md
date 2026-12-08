# Security Policy

## Supported Versions

Security fixes are released on the latest `1.x` minor/patch version of `prodseal`.

| Version | Supported |
| :--- | :---: |
| `1.x` (latest) | Yes |
| `< 1.0` | No |

## Redaction-First Security Invariant (P0)

`prodseal` scans arbitrary repositories—including repositories that may contain live API keys, private keys, or database credentials—and emits reports to terminals, CI logs, JSON baselines, Markdown summaries, and SARIF 2.1.0 uploads.

Accordingly, we enforce a **Redaction-First Security Invariant**:

1. Every secret match or credential-bearing connection string MUST be redacted (`[REDACTED:<rule-id>]`) **before** any downstream rule bucket, snippet extractor, JSON/Markdown/SARIF formatter, or baseline writer inspects the line.
2. Any defect capable of echoing an unredacted secret value to `stdout`, `stderr`, baseline files, or SARIF output is classified and triaged as a **P0 security vulnerability**.
3. Other in-scope P0/P1 vulnerability classes include:
   - Command injection or arbitrary code execution in `bin/cli.mjs`, `src/dom-runner.mjs`, `src/installer.mjs`, or `action.yml`.
   - Path traversal or destructive file overwrites outside the intended workspace/install target in `prodseal init` / `prodseal uninstall`.
   - ReDoS (catastrophic regex backtracking) in `preflight-scan.mjs` or `rules-catalog.mjs` that hangs CI runners on untrusted input.
   - Symlink traversal loops or unsafe file reads during repository scanning.

## Reporting a Vulnerability

**Please do NOT open a public GitHub Issue for security vulnerabilities.**

Instead, report privately via **GitHub Private Vulnerability Reporting**:

1. Navigate to `https://github.com/0xheycat/prodseal/security/advisories/new`.
2. Include:
   - Affected version and Node.js / OS environment.
   - Minimal reproduction steps or synthetic proof-of-concept fixture (**never** send real production credentials).
   - Expected vs actual behavior and security impact.

### Response SLA

- **Acknowledgment:** Within **48 hours** of receipt.
- **Triage & severity assessment:** Within **5 business days**.
- **Patch & coordinated disclosure:** Critical/P0 issues (including any violation of the Redaction-First Security Invariant) are prioritized for immediate patch release, regression test coverage, and credit (if desired) in the security advisory and release notes.
