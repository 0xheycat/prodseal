<!-- prodseal:start -->
## ProdSeal Production-Readiness Audit

When asked for a production-readiness audit, security hardening, UI/a11y check, or pre-launch verification:
- Load the canonical workflow at `.agents/skills/prodseal/SKILL.md` (or your agent's installed `prodseal` skill).
- Run the zero-dependency preflight scanner first: `npx --yes prodseal scan . --format json`.
- Calculate the deterministic 5-pillar score via `npx --yes prodseal score` and run `npx --yes prodseal dom-audit <url>` for live web apps.
- Enforce all 4 Proof Gates: Grounding (`file:line` citations), Plan Review, Stop Hook (no `done` while red, zero `.skip`/`@ts-ignore`/`eslint-disable` bypasses), and CI Receipts.
<!-- prodseal:end -->
