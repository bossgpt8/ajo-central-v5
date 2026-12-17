# Design Verification

## Original design checks

- All 18 requested page entry components plus one interface-states reference exist in the mockup sandbox and are registered by the preview loader.
- All 19 preview routes returned successful responses through the shared proxy. This is a route/registry smoke check, not an interactive browser test.
- The mockup sandbox TypeScript check passed after the final preview corrections.
- Visually inspected the desktop Dashboard, mobile Payments and full-page desktop Advance Payment with the screenshot tool. No browser runtime errors appeared in those captures.
- The final preview workflow restarted successfully and its logs contained no startup or compilation errors.
- All 38 responsive canvas frames are live: one desktop and one mobile frame for each of the 19 preview entries.
- The review-document checks found all 18 screens, 23 specification-section mappings, 20 original test categories and eight implementation phases.
- The self-contained HTML review document has no external asset dependencies.
- Application APIs, database schema and live authentication remain unchanged.

## Design corrections included

- Ten distinct Market Women members, assigned once each across five shared collection numbers.
- Fixed illustrative 2026 dates, consistent upcoming and completed turns, and separate Daily Savers examples.
- Filter-derived payment/payout summaries and local-only approval demonstrations.
- One advance receipt with chronological allocations, a skipped already-paid date and a next-unpaid date. The later confirmed rules permit whole-period allocation with a visible unused-credit remainder.
- The original advance example illustrated restoring allocations after a receipt reversal. The updated preview instead blocks cancellation pending the unresolved funds-held-versus-recorded-in-error policy, preserving receipt, allocations and unused credit.
- Contribution-history reversal preserves the original and cannot add a second reversal for the same sample receipt.
- Reason-required confirmation dialogs, retained reversal reasons/actors/times, completed-member locks and labelled staff-denied examples.
- Illustrative report filtering, actual sample CSV download and printable report handling.

## Deliberate limitations

The previews are isolated screen scenarios using illustrative data and in-memory state. Navigating or reloading does not demonstrate shared persistent state. Controls simulate review interactions only; role switches are not security. No end-to-end interaction test, live authentication test, real database persistence check, money transfer, concurrency proof, bank reconciliation, backup or restore was performed because the live application is out of scope.

The owner now chooses per group whether equality is measured before or after fees. Recipient arrangements and fee exceptions must satisfy that choice; equal two-person sample slots are not the only permitted arrangement.

## Owner-control design update

The user authorised updating the existing blue-and-white previews with the subsequently confirmed rules. These changes remain within the design sandbox. Owner controls and financial actions are labelled local demonstrations, with unresolved financial edge cases explicitly pending.

### Checks completed for this update

- The final sandbox TypeScript check passed, and `git diff --check` found no whitespace errors.
- All 19 preview routes returned successful HTML responses after the final source changes. This checks route availability, not interactions.
- Inspected desktop Group Form, desktop Advance Payment, full-page desktop Member Form and mobile Payouts captures. The captures showed the blue-and-white identity, readable controls and no browser runtime errors.
- Checked the restarted preview workflow logs: the server started cleanly without compilation errors.
- Reviewed the source paths for allocation snapshots, event balances, owner/admin restrictions, shortfall acknowledgements, reversal locking, credit settlement and renewal gates. These are prototype checks, not evidence of server-enforced financial safety.
- Regenerated the self-contained review package with an updated owner-controls review guide.

No automated interactive browser test was run. In particular, expanded sections, dialogs and scenario changes were reviewed in source rather than all exercised in a browser. No live financial data or authentication was introduced.

### Included design safeguards

- Fee examples show per-occurrence, per-member cycle and total cycle amounts. Fractional-kobo percentage cases and unresolved separate-fee after-fee equality are blocked rather than rounded or approved by assumption.
- Schedule examples show actual, non-overlapping contribution dates and corresponding pots. Monthly edge cases remain pending.
- Late-join examples distinguish contributions due so far from future scheduled contributions and include the joining date when it is a scheduled date.
- Advance inputs are locked after recording so editing a form cannot reinterpret saved example allocations. Selected-date counts must match full-period coverage, and unused credit reconciles to receipt minus allocations.
- Payout event recording uses an explicitly no-fee example in both full and instalment modes; hypothetical fee deductions do not change the amount actually recorded.
- Number locks and event reversals are shown separately from payout completion and returned money. A new payout cannot reuse an old owner-unlock approval.
- Cycle start requires a completed-cycle scenario, explicit review and confirmation. Refund approval and confirmation of actual outside-app payment are distinct.
