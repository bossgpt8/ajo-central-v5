# Build Roadmap and Acceptance Matrix

## 1. Build authorisation

This roadmap is a proposal for later implementation, not approval to begin it. The listed business-policy decisions have now been agreed in `07-approved-rules.md`; references below to approving those policies are historical gates now satisfied at the policy level. Actual per-group settings, implementation and release verification remain required. The consolidated form explicitly did not authorise implementation, publishing or a GitHub push. Use real database-backed operations when authorised to build; keep demo fixtures separate. Never label a page complete solely because its backend exists, or an operation complete solely because its UI exists.

## 2. Eight implementation phases

### Phase 1 — Project setup, database and authentication
**Deliver:** modular frontend/backend, versioned schema and migrations, managed identity sessions, invite-only app grants, verified owner bootstrap, server permissions, development/test separation, error handling, security baseline and app shell.

**Gate:** owner signs in, unknown/suspended user is denied, staff cannot enumerate other groups through URLs/API/reports, sessions expire correctly, constraints survive restart. Test setup migrations on an empty database and existing version; no shared passwords or assumed production owner. Test mobile navigation, focus and denied states.

### Phase 2 — Groups and member management
**Deliver:** group create/edit/pause/resume/close/archive/safe delete; owner-selected schedules, fee terms, equality basis and payout policies; person and independent membership management; owner-reviewed late joining, departure settlements, prospective amount changes and impact review.

**Gate:** two groups retain different rules; one person has independent histories; removal does not erase records; unsafe delete is blocked; join/exit/pause policies are approved before activation. Reload and a second session observe saved state. Test mobile create/edit validation and role-restricted paths.

### Phase 3 — Collection numbers and shared slots
**Deliver:** cycle/slot model, manual numbers, multiple recipients, move/swap/rearrange preview, collected-member locks and audit.

**Gate:** two/three/more members share a slot without merging identities; uncollected moves work, collected moves fail at UI and server, including a payout race. Duplicate commands and invalid revisions do not create duplicate assignments. Fairness, rounding and snapshot policies approved. Reload preserves order; keyboard/touch controls do not require drag-and-drop.

### Phase 4 — Contribution schedules and payment centre
**Deliver:** daily/weekly/monthly/5-day/10-day/custom-interval/custom-date schedules; versioned periods and obligations; scoped individual/bulk manual confirmation; accurate summaries.

**Gate:** schedule generation is idempotent and timezone-correct; two concurrent approvals cannot overpay an obligation; bulk selected rows are revalidated atomically; no approval on mere button opening. Reload/other session shows status, approver and receipt history. Mobile selection and confirmation remain clear.

### Phase 5 — Advance payments and reversals
**Deliver:** single receipts; owner-selected oldest-unpaid-first or operator-selected eligible allocations; already-paid skipping; full-contribution settlement with visible unused credit; owner-reviewed end-of-cycle credit settlement; original-plus-reversal history and exact status restoration.

**Gate:** ₦8,000 at ₦2,000 covers exactly four eligible periods; no duplicate bank transfers fabricated; amount conserves kobo; races cannot double-allocate credit; repeated reversal does not reverse twice. Test future amount changes, cycle limits and timeout retries. Verify persistence and reason visibility on mobile/history/export.

### Phase 6 — Payout management and calendar
**Deliver:** grouped collection calendar, per-member expected entitlements, expected-pot shares, gross/fee/net views, explicit shortfall acknowledgement for owner/authorised admins, owner-configured full or instalment payouts, reason-required payment reversals, configured number locking and owner-reviewed next-cycle start.

**Gate:** two shared recipients each get independent confirmation; expected shares remain unchanged by late receipts; no automatic money transfer; payout/rearrangement race cannot violate completed locks; repeated payout/revoke remains safe. Dates/group filters agree with schedule; reload and other sessions show completion and history.

### Confirmed-rule checks added during design review

These checks extend the phase gates above. They are future live-application acceptance criteria, not claims that the local previews provide secure or persistent operations.

| Area | Required check |
|---|---|
| Owner policies | Fee terms, equality basis, allocation rules, lock rules and schedule choices are owner-controlled on the server, not merely hidden in the interface. |
| Contribution/collection schedules | Each contribution period belongs to the intended expected pot without omissions or double counting; irregular final windows require explicit handling. |
| Equal payouts and fees | Validate the selected before-fee or after-fee equality rule across all recipients and individual fee exceptions; preserve completed payouts. Unresolved separate-fee net comparisons must be blocked with an explanation. |
| Full contributions | A receipt settles only fully covered obligations; unused credit remains visible and is not treated as a partial contribution or fresh receipt on reuse. |
| Advance allocation | Enforce the owner-selected rule; operator-selected dates must be eligible and unpaid, with a full before-confirmation allocation preview. |
| Late joining | Audit the owner's contribution-start and overdue-clearance choices. Ordinary shortfall permission cannot override a joiner's explicit clearance requirement. |
| Departure | Separate permission to leave, future-obligation decisions, settlement approval and actual refund payment. Preserve original history; require a reviewed funding/equality plan for unsupported impacts. |
| Instalments | Each actual payment reduces one entitlement exactly once; zero, negative, excessive and duplicate payments fail. Partial payment does not complete a recipient or cycle. |
| Locking and reversal | Apply first-payment/full-payment thresholds independently of payout completion. Under zero-recorded-payout unlocking, reversing one instalment cannot unlock while another unreversed payment remains. |
| Pause and amount changes | Owner-reviewed dated previews preserve existing debts and past records; prepaid coverage changes use explicit linked adjustments, not overwritten receipts. |
| Credit at cycle end | Owner decides each same-group carry-forward or external refund. Credit cannot disappear before a destination cycle or actual refund exists, and carry-forward is not fresh income. |
| Renewal | Only the owner reviews and starts the next cycle. No automatic renewal, debt erasure, credit movement or false completion for departed/unpaid members. |

### Phase 7 — Reports, administrators and activity history
**Deliver:** accurate date/group/member/status reports, receipt-date versus due-date basis, advance/pending payout views, CSV/print, staff invitations and permission changes, read-only searchable audit, business settings and copy-only WhatsApp templates.

**Gate:** every report reconciles to source records/reversals; one advance counted once as received; per-period coverage distinct; exports enforce current scope and neutralise spreadsheet formulas; no history-edit route; last owner protected. Permission revocation takes effect without trusting stale UI. Saved settings survive restart and do not reinterpret prior currency/date records. Mobile reports/print readable.

### Phase 8 — UI refinement, security testing and deployment
**Deliver:** operator walkthrough fixes, automated integrity and regression tests, accessibility review, security validation, actual backup/export and restore runbook/drill, environment-specific owner setup, release checklist.

**Gate:** all 20 original test categories and additional edge cases pass, no dead primary controls, mobile/desktop full journeys work with real persistence, least privilege and CSRF/session controls verified, restore proved on an isolated test target, no demo data promoted as real data. Publishing is a separate explicit user decision; verify production owner, migrations and health after an approved release.

## 3. Original specification traceability

| Brief section | Design/workflow coverage | Rule/model coverage | Later verification |
|---|---|---|---|
| 1 Project overview | Full screen inventory and daily-task journeys | Real persistent system planned, illustrative-only prototype | End-to-end operator acceptance after phased build |
| 2 Simplicity | Large controls, plain confirmations, mobile bottom navigation/desktop sidebar | Accessibility and non-colour statuses | Keyboard, contrast, zoom, touch and operator walkthrough |
| 3 Technology | Modular architecture plan | React/Express/PostgreSQL/Drizzle/Zod, migrations | Clean setup, typecheck, migration and persistence tests |
| 4 Authentication/admins | Login, Administrators, denied states | Identity + app grants, per-action/group authorisation | T17, T21, T29 |
| 5 Dashboard | Daily tasks, totals, quick actions, upcoming/history links | Scoped real read models later | T19; reconcile summary to source records |
| 6 Groups | Groups, GroupForm, GroupDetails lifecycle/effective-date previews | Schedule versions; historical snapshots | T01–T03, T18, T25 |
| 7 Members | GroupMembers, MemberForm, MemberProfile | Person separate from membership and participation episode | T01, T16, T24 |
| 8 Collection numbers | CollectionNumbers shared/move/swap/lock | Slots and assignments, completed locks | T04–T07, T23 |
| 9 Contributions | Payments individual/bulk previews | Obligations, receipts, idempotency and transactions | T08–T10, T20 |
| 10 Advances | AdvancePayment allocation preview and history | One receipt, many allocations, credit policy | T11–T12, T22 |
| 11 Reversals | ContributionHistory reason/confirmation/original record | Reversal and allocation-reversal events | T13, T16, T26 |
| 12 Payouts | Payouts per-member Mark as Paid and Revoke | Expected-pot entitlement snapshots; independent completion | T14–T15, T23, T27 |
| 13 Calendar | CollectionCalendar date/group/next-turn view | Group shared recipients under slot/date | T05, T27 |
| 14 Reports | Reports, MemberProfile, CSV/print | Precise net events, clear date basis/direction | T19, T28 |
| 15 Activity | ActivityHistory filters, actor/time/old/new/reason | Append-only audit in same transaction | T16, T26, T29 |
| 16 Settings | Settings currency/timezone/date/security/export | Versioned prefs, stable historical money | T03, T18, T30 |
| 17 WhatsApp | Settings copy-only message templates | No dispatch dependency, explicit consent before future sending | No automatic send; clipboard failure handling |
| 18 Pages | All 18 screens and extra States reference | Mobile and desktop counterparts | Coverage check and responsive walkthrough |
| 19 Database | Relational model document | Keys/FKs/indexes/precise money/restrict deletes | T01, T16, T20, T26 |
| 20 Financial safety | Explicit confirmations/reversal/shortfall wording | Transactions, concurrency, server totals, immutable history | T08–T20 and edge cases |
| 21 Testing | Test matrix below | Nigerian examples, reproducible fixtures | All original 20 categories covered |
| 22 Workflow | Eight phases above, gated delivery | No placeholder replacement or false completion | Phase-by-phase run/regression/persistence checks |
| 23 Final acceptance | Final release gate below | Nothing omitted because difficult | Operator and owner sign-off after real implementation |

## 4. Original twenty critical test categories

These are **planned application tests**, not claims that the design prototype implements these safeguards.

| ID | Test | Observable expected outcome | Phase |
|---|---|---|---|
| T01 | Independent groups | Creating/editing group A does not mutate group B or cross-membership history. | 2 |
| T02 | Different amounts | Weekly ₦5,000 and daily ₦2,000 obligations use their own group/version. | 2, 4 |
| T03 | Schedule types | Daily, weekly, monthly, 5-day, 10-day, custom interval and explicit dates generate approved dates exactly once. | 4 |
| T04 | Manual assignment | Operator can assign a chosen available/shared number; system does not force numbering. | 3 |
| T05 | Shared collection number | Two, three and more distinct memberships share one slot/date and retain independent records/shares. | 3, 6 |
| T06 | Move uncollected | Move/swap previews correct dates and updates only eligible future assignments with audit. | 3 |
| T07 | Lock collected | Attempted move through UI, direct request and concurrent race is rejected after completion. | 3, 6 |
| T08 | Approve contribution | Confirming actual receipt settles intended obligation and records amount, actor and time. Cancel does nothing. | 4 |
| T09 | Duplicate prevention | Repeated confirmation/retry with same key creates one receipt effect; different-key overlap cannot over-allocate. | 4 |
| T10 | Bulk approval | Only selected reviewed obligations change; stale/unauthorised selection rejects the batch without hidden partial success. | 4 |
| T11 | Four-period advance | One ₦8,000 receipt at ₦2,000/day covers four eligible periods; next remains unpaid. | 5 |
| T12 | Allocation correctness | Skip paid periods, honour approved ordering and per-period amounts, conserve money and expose remainder. | 5 |
| T13 | Revoke contribution | Required reason creates reversal, preserves original and restores precise obligation/credit state once. | 5 |
| T14 | Confirm payout | Only named recipient becomes Paid; amount, actor/time and lock recorded; peer in shared slot remains independent. | 6 |
| T15 | Revoke payout | Reason-required linked reversal restores pending status; original remains; number lock follows approved policy. | 6 |
| T16 | Preserve history | Remove/archive/revoke cannot erase payments, payouts, memberships or audit links. | 2–7 |
| T17 | Admin permissions | Separate approve/revoke/confirm/report grants and group restrictions enforced server-side. | 1, 7 |
| T18 | Prospective settings | Amount/cadence updates preserve past obligations/receipts and explicitly review funded future periods. | 2, 4, 5 |
| T19 | Accurate totals | Expected, allocated coverage, receipt-date inflows, arrears and net payouts reconcile without advance double counting. | 7 |
| T20 | Concurrent approvals | Simultaneous competing writes cannot create duplicate receipt effects, negative credit or overpaid obligation. | 4–6 |

## 5. Additional edge-case acceptance

| ID | Risk | Required check |
|---|---|---|
| T21 | Access leakage | Staff cannot infer inaccessible group names/counts via dashboard, search, direct IDs, report filters or export downloads. |
| T22 | Unsettled policy | Non-divisible advance, surplus beyond cycle, overdue targeting and partial contribution show explicit policy-required errors until approved. |
| T23 | Concurrent payout/reorder | Payout and rearrangement contend on same state; stale operation fails without rewriting entitlement/completion history. |
| T24 | Membership changes | Late join, suspended member, removed member and transfer preserve old debts/receipts and apply only approved prospective effects. |
| T25 | Lifecycle/pausing | Draft delete allowed only when empty; archived data remains reportable; pause/resume/close do not silently reschedule. |
| T26 | Reversal races | Concurrent or repeated reversals capped to effective original amount; released allocation versus cancelled receipt produce distinct results. |
| T27 | Shared-pot fairness | Uneven slots/rounding policy explicit; exact kobo sums match pot; shortages do not shrink expected shares; completed shares immutable. |
| T28 | Reporting/export | Date basis disclosed, reversed originals and net totals agree, CSV escaping and permissions hold, print shows filters/timezone and readable totals. |
| T29 | Identity changes | Suspended identity, revoked permission, expired invite, reused invite and last-owner removal fail safely; audit remains intact. |
| T30 | Dates/currency | Leap day, Jan 31 monthly anchor, explicit dates, timezone boundary and currency preference cannot corrupt historical amounts or dates. |
| T31 | Accessibility | Keyboard-only approvals, dialog focus trap/Escape/restore, visible focus, screen-reader labels, 200% zoom and colour-independent status. |
| T32 | Persistence/recovery | Reload, server restart and second session agree; interrupted response retry finds original result; verified isolated backup restoration reconciles ledger. |
| T33 | Honest notifications | Copy template reflects edited text; clipboard failure does not show false success; no automatic network send. |

## 6. Verification for this design-only task

- Check the sandbox's TypeScript compilation.
- Check all 18 preview entry files plus the extra states reference exist and load.
- Check a representative desktop and phone rendering with the screenshot tool.
- Review financial sample consistency, meaningful local actions, confirmation wording, required reversal reason and status transitions in the code.
- Inspect workflow/browser logs after one final restart.
- Confirm no backend, database or live authentication changes were made.
- Produce a self-contained review document and present the canvas designs.

These checks do not prove database persistence, live security, real concurrency, delivery, bank reconciliation or restoration. Those require the later application phases above.

## 7. Final application acceptance gate

The finished application will only be accepted after the owner securely logs in; manages administrators and group restrictions; creates independent groups with custom schedules; manages independent memberships; manually shares/rearranges uncollected numbers while collected members remain locked; confirms individual/bulk contributions; records correctly allocated advances; confirms/revokes payouts and contribution approvals without erasing history; exports accurate reports; and completes daily workflows comfortably on phone and desktop.

All original specification acceptance requirements remain in scope for the future application, even though none are represented as live financial functionality in this design task.
