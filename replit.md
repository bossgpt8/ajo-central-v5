# AJO CENTRAL

Smarter Ajo Management: an operator-first platform for independent rotating-savings groups.

## Current scope

The user requested planning and designs before live implementation. The review package is in `docs/ajo-central/`, with illustrative responsive screens in the mockup sandbox. Do not treat the prototype as a persistent or secured financial application.

All remaining questions in the consolidated policy form have been approved. `docs/ajo-central/07-approved-rules.md` contains their exact wording and supersedes older open-policy notes. V5 is being prepared for Vercel with Firebase Authentication for verified email/password only and PostgreSQL for all AJO data. Existing Firebase identity links require owner approval, except the explicitly nominated first owner claiming the bootstrapped owner row. The user instructed: always push AJO CENTRAL changes to the verified public GitHub repository `bossgpt8/ajo-central-v5` on `main` without asking for approval each time. Verify the destination before pushing; never force-push or change repository visibility. Do not trigger a separate manual publish.

## Run & Operate

- `pnpm --filter @workspace/api-server run dev` — run the API server (port 5000)
- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from the OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- Required server env: `DATABASE_URL`, `AJO_OWNER_EMAIL`, `FIREBASE_PROJECT_ID`
- Required Vite env for sign-in: `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_APP_ID`

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- API: Express 5
- DB: PostgreSQL + Drizzle ORM
- Validation: Zod (`zod/v4`), `drizzle-zod`
- API codegen: Orval (from OpenAPI spec)
- Build: esbuild (CJS bundle)

## Where things live

- `docs/ajo-central/README.md` — review-package index.
- `docs/ajo-central/review.html` — self-contained planning document.
- `artifacts/mockup-sandbox/src/components/mockups/ajo-central/` — illustrative screen designs.
- `scripts/src/build-ajo-review.mjs` — builds the review document from its Markdown sources.

## Architecture decisions

- Live stack: React/TypeScript, Express, Firebase Authentication for verified email/password, PostgreSQL/Drizzle and Zod.
- PostgreSQL remains authoritative for AJO roles, group access and all financial data. Non-owner Firebase identity links require owner approval.
- Financial records must retain original events and linked reason-required reversals; use integer minor units and transactional commands.

## Product

The future product covers groups, memberships, manual contributions, advances, shared collection numbers, independent payouts, reports and administrator controls. Full scope and phased acceptance checks remain in the review package.

## User preferences

- Plan everything and designs first.
- Settle all remaining rules before building the live application.
- Ask the remaining planning questions together in one form, not one at a time.
- Confirmed: if a pot cannot split exactly equally in whole kobo, the owner must adjust the plan before the cycle starts; do not give one recipient the rounding remainder.
- Confirmed: the owner chooses the percentage-fee rounding rule per group from nearest kobo with exact halves rounded up, always round down, or always round up. No automatic default; rounding must still respect the group's equality rule.
- Confirmed: the owner chooses per group whether payout fees come from the first instalment or are spread proportionally across instalments. The approved small-instalment and final-kobo rules are in `07-approved-rules.md`.
- Confirmed: after-fee payout equality counts all organiser fees, including separately collected fees, not just payout deductions. Before-fee equality compares gross payouts.
- Confirmed: the owner sets the due-date rule for separately collected organiser fees per group.
- Confirmed: the owner chooses per group whether overdue organiser fees block a member's payout. Allowing collection preserves the fee debt; ordinary payout or contribution-shortfall permissions do not imply authority to bypass a blocking fee policy.
- Confirmed: the owner decides recurring organiser fees separately for each late joiner, subject to the group's equality rule.
- The operator wants blue and white as the brand colours. Preserve distinct green, yellow and red payment-status indicators.
- Prioritise simplicity for an older operator: readable text, obvious controls, plain English and mobile-first workflows.
- Confirmed: shared-number recipients split the expected contribution pot equally. Late contributions remain outstanding rather than reducing expected payouts.
- Confirmed: everyone must receive equally. The owner chooses per group whether equality is measured before fees or after fees. Validate arrangements and fee exceptions against that explicit choice.
- Confirmed: a savings cycle finishes after every continuing recipient fully collects and all owner-approved pre-payout exits are settled. Never label an exited member as Collected; finishing does not erase outstanding contributions.
- Confirmed: allow owner-reviewed contribution-amount changes during an active cycle. For each change, the owner chooses whether prepaid future dates remain covered at the old amount or are adjusted to the new amount. Preview impacts and preserve original payments; no silent repricing or automatic refunds.
- Confirmed: the owner reviews members, collection order, dates, contribution amount and fees before starting each new cycle. No automatic renewal; preserve completed-cycle history, debts and unused credit.
- Confirmed: keep extra contribution money as visible credit towards the member's next contribution.
- Confirmed: require full contributions; partial contributions are not allowed. Unused credit does not settle a period until its full amount is covered.
- Confirmed: the owner and specifically authorised admins may record payouts while contributions are outstanding, after acknowledging a shortfall warning. Other staff may not.
- Confirmed: new members may join the current cycle. The owner decides when adding them whether they owe contributions from the cycle's start or their joining date.
- Confirmed: a member may leave before the cycle finishes only with owner approval. Preserve history and outstanding debts; approval alone does not authorise a refund or cancel future obligations.
- Confirmed: for each departing member who has already collected, the owner decides whether remaining cycle contributions are still owed. Record this separately from permission to leave; do not infer cancellation of existing arrears.
- Confirmed: when a member leaves before collecting, the owner decides each settlement after reviewing contributions paid, credit, debts and any proposed refund. No automatic refund or money transfer.
- Confirmed: the owner chooses per group whether payouts must be full or may use instalments. Show each payment and remaining balance; a payout is complete only when fully paid. Full-contribution rules remain unchanged.
- Confirmed: the owner chooses per group whether collection numbers lock after the first payout payment or only after full payment. Any allowed move must preserve existing payment history and prevent a second payout entitlement.
- Confirmed: the owner chooses per group whether payout reversals keep the number locked pending owner approval or unlock it when no recorded payout remains. Reversal is not proof of returned funds.
- Confirmed: when pausing a group, the owner chooses whether future contribution and collection dates stay unchanged or shift forward. Preview affected dates; preserve past payments and existing debts.
- Confirmed: the owner decides for each late joiner whether overdue contributions must be cleared before collecting. Allowing collection does not forgive debt. Mid-cycle changes must pass the approved funding/equality review without changing fully or partly paid entitlements; otherwise refuse the change and offer the next cycle.
- Confirmed: the owner chooses per group whether contributions and collection turns follow the same schedule or separate schedules. Preview the contribution periods funding each expected pot and validate equal member payouts.
- Confirmed: the owner sets organiser fees per group: fixed amount or percentage of each member's scheduled payout; separate collection or payout deduction; once per member per cycle or every contribution period. The owner may make individual fee exceptions, subject to the group's equality rule. No amount or rate has been approved.

- Confirmed: the owner sets advance allocation rules per group: oldest unpaid dates first or authorised operator-selected unpaid dates. Skip paid dates, preview allocations, settle whole contributions and retain unused credit.
- Confirmed: the owner decides each case of unused credit at cycle end: carry into the member's next cycle in the same group or refund outside the app. Keep the balance visible until explicitly settled; no automatic transfer or refund.

## Gotchas

- Prototype actions reset on reload and do not enforce real financial or permission safety.
- The approved rules, not illustrative screen data or superseded open-policy notes, govern future implementation. Runtime policy failures must be explained and blocked, never bypassed by silent defaults.
- Do not configure payment gateways, automated messages or bank feeds as dependencies for the core manual workflow.

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details
