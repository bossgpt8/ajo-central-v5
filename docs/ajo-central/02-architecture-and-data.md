# Proposed Architecture and Data Model

## 1. Status and stack

This is a proposed architecture, not an implemented backend. Keep the existing service and shared-library structure. Do not provision authentication, migrate the database or change API contracts during design-only work.

- React + TypeScript, Tailwind, accessible reusable controls, responsive pages.
- Express + TypeScript with thin routes, Zod validation, application services and database repositories.
- PostgreSQL + Drizzle, explicit versioned migrations; separate development/test/demo fixtures.
- OpenAPI contract first during implementation; generated client hooks and server validators.
- Integer kobo for money, PostgreSQL bigint, decimal strings in JSON. Parse decimal input strictly; no floating-point amount arithmetic. Bound amounts to supported safe limits or use BigInt end-to-end.
- Business dates calculated in Africa/Lagos by default; events stored in UTC with timezone-aware timestamps. Scheduled business dates use date-only values, not UTC-midnight shortcuts.
- A timezone-aware date library with explicit interval, monthly-anchor and end-of-month tests.

## 2. Authentication and access proposal

Confirmed business requirements now override earlier questions in this proposal: verified email and password only, invite-only app access, explicit verified owner nomination, provider-managed recovery, and the approved access rules in `07-approved-rules.md`. No Google sign-in. Actual owner nomination and working email access must be verified before launch.

Recommend Replit-managed Clerk for identity/session management, with app-owned roles, per-action permissions and group assignments in PostgreSQL. Clerk identifies the person; it does not enforce AJO CENTRAL's group or financial permissions.

Planning inspection found authentication **not configured**. No tenant or user has been created. Do not implement homegrown passwords or shared credentials. The final integration must use the provider's supported session verification, secure transport and cookie protections where applicable. Session representation may differ from traditional database-backed Express sessions; review this with the operator before implementation if server-stored sessions are a strict requirement.

Invite-only access requires both a verified identity and an active application user grant. An authenticated but uninvited identity has no business access. Invitations have single-use, expiring, identity-bound acceptance. Validate grants on each sensitive request; do not depend on a stale browser role or long-lived permission claim.

Owner bootstrap must verify the owner identity out of band, use configuration rather than “first person to register,” be idempotent, and never recreate a revoked grant on every start. Development and production identities are separate; publishing will need a separately verified production owner setup, not copied identity IDs.

Use application-level staff account creation/invitation with a working provider sign-in flow; clarify email availability for the operator. Do not assume phone/SMS sign-in is available. Recovery must not involve staff sharing passwords.

Sources consulted: [Replit Clerk Auth](https://docs.replit.com/features/auth-and-identity/clerk-auth), [Add login](https://docs.replit.com/build/add-login). Re-check current provider capabilities at implementation time.

## 3. Layers and future API surface

1. **Presentation:** accessible forms and confirmations; no authoritative financial calculations.
2. **Contract boundary:** authenticated identity, Zod schemas, request limits, consistent errors and idempotency keys.
3. **Application services:** group lifecycle, memberships, schedule generation, allocation, reversal, payout and reporting policies.
4. **Persistence:** Drizzle repositories, FK/check/unique constraints, row locks and atomic transaction boundaries.
5. **Read models:** scoped dashboard totals and report queries derived from immutable financial events and obligation snapshots.

Proposed route families: /session, /dashboard, /groups, /members, /memberships, /cycles, /schedules, /collection-slots, /payment-previews, /payments, /payment-reversals, /payout-previews, /payouts, /payout-reversals, /reports, /activity, /administrators, /invitations, /settings, /exports.

Commands should be intent-based (confirm receipt, reverse allocation, confirm payout), not a generic writable “paid” boolean. Every preview returns a revision/version token. Confirmation revalidates that version inside a transaction; changed allocations, memberships, amounts or permissions invalidate the preview.

## 4. Relational model

All entities have immutable opaque IDs, appropriate created timestamps and FK constraints. Names and collection numbers are not identifiers. Mutable configuration has a revision/version; archived records retain references.

| Entity | Key proposed attributes | Relationship and integrity rule |
|---|---|---|
| Businesses | id, name, currency, timezone | One initial business; scope every business-owned record even if multi-business UI is out of scope. |
| Users | id, business_id, identity_subject, status, display_name | Unique provider identity per business; suspended users rejected. |
| Roles | id, business_id, key | Owner, administrator, staff templates. |
| Permissions | key, description | Separate view/manage/approve/revoke/confirm/export/admin/settings capabilities. |
| UserRoles / UserPermissions | user_id, role_id or permission_key, grant mode | Define effective permission precedence explicitly; deny by default. |
| UserGroupAccess | user_id, group_id | Composite unique; no assignment means no group access for restricted staff. |
| Invitations | id, target identity reference, role, expires_at, accepted_at | One-time, expiry checked; don't grant role from browser input. |
| Members | id, business_id, full_name, phone, optional address/notes | Person independent of group; phone assists matching but is not unconditionally unique. |
| Groups | id, business_id, name, description, status, revision | Independent operation; lifecycle guarded by balances/obligations. |
| Cycles | id, group_id, label, start_date, planned_end_date, status, revision | Explicit cycle boundary rather than assuming member count equals number of turns. |
| Memberships | id, group_id, member_id, joined_on, exited_on, status | Independent record per group participation episode. |
| CycleParticipants | id, cycle_id, membership_id, eligible dates, terms version | Snapshot cycle participation; rejoining doesn't rewrite prior participation. |
| ScheduleVersions | id, group_id, cycle_id, effective_from, amount_kobo, recurrence_type, interval, anchor, timezone | Immutable applied version; one amount for all applicable participants in that version. |
| CustomScheduleDates | schedule_version_id, due_on, ordinal | Unique due date/ordinal per version; validate ordering and duplicates. |
| ContributionPeriods | id, cycle_id, schedule_version_id, ordinal, due_on | Unique generation identity; preserve prior amount/cadence versions. |
| ContributionObligations | id, period_id, cycle_participant_id, expected_kobo, revision | Unique participant/period; expected amount snapshot. |
| Payments | id, group_id, membership_id, amount_kobo, received_at, approved_at, actor_id, reference | One record per real receipt; positive amount and immutable source. |
| PaymentAllocations | id, payment_id, obligation_id, amount_kobo, created_by | Scope must match membership/group/currency; no over-allocation. |
| PaymentReversals | id, payment_id, amount_kobo, reason, actor_id, occurred_at | Original preserved; explicit transaction-reversal semantics. |
| AllocationReversals | id, allocation_id, payment_reversal_id, amount_kobo | Allows selected-period correction, not only all-or-nothing receipt erasure. |
| CreditApplications | id, payment_id, obligation_id, amount_kobo | Can share allocation representation; audit use of previously unallocated funds. |
| CollectionSlots | id, cycle_id, number, scheduled_on, revision | Unique number within cycle, many assignments; no unique member-count constraint. |
| CollectionAssignments | id, slot_id, cycle_participant_id, valid_from, superseded_by | Multiple members per slot; one active assignment per participant if one payout/cycle is approved. |
| PayoutEntitlements | id, assignment_id, basis_snapshot, amount_kobo, revision | Expected pot and recipient cohort frozen at an approved point; timing is pending policy. |
| Payouts | id, entitlement_id, amount_kobo, paid_at, actor_id | Individual recipient confirmation; one effective completion per entitlement. |
| PayoutReversals | id, payout_id, amount_kobo, reason, actor_id, occurred_at | No destructive update; pending status is derived, lock policy remains separate. |
| ActivityLogs | id, actor_id, action, entity references, before, after, reason, occurred_at | Append-only to application users; written with the financial/configuration action. |
| BusinessSettings | business_id, version, preferences, notification policy | Currency changes cannot reinterpret historical money. |
| NotificationTemplates | id, business_id, purpose, text, version | Copy-only initially; no dispatch. |
| IdempotencyRequests | scope, actor_id, key, request_hash, result_reference, status | Unique scope/key; same key with different payload rejected. |
| ExportJobs | id, actor_id, scope_snapshot, format, status, expires_at | Recheck access before download, expiring file access, export audit. |

Notifications/outbox may be added later only when actual sending is approved; the copy-only design needs no sending job.

### Relationship outline

Business → Users / Groups / Members / Settings  
Member → Memberships → CycleParticipants ← Cycles ← Group  
Cycle → ScheduleVersions → ContributionPeriods → ContributionObligations  
Membership → Payments → PaymentAllocations → ContributionObligations  
PaymentAllocations → AllocationReversals ← PaymentReversals ← Payments  
Cycle → CollectionSlots → CollectionAssignments ← CycleParticipants  
CollectionAssignment → PayoutEntitlement → Payouts → PayoutReversals  
User → permissions + group access + every action's audit actor

## 5. Financial invariants

- Effective allocation = original allocation minus its recorded allocation reversals.
- Effective received amount = original receipt minus actual receipt reversals. Merely releasing one allocation does not mean money left the operator's custody.
- Unallocated credit = effective receipt amount minus effective allocations. It must never be negative.
- Outstanding obligation = expected amount minus effective allocations, never negative. Partial status is exposed only under an approved policy.
- Net confirmed payouts = original confirmed amounts minus payout-confirmation reversals. Reversal corrects the record, not the bank.
- Expected pot = sum of the approved round's eligible contribution obligation snapshots. Which periods constitute a collection round is an unresolved policy.
- Equal recipient split must conserve every kobo. Remainder distribution is blocked until an explicit deterministic rounding rule is approved.
- “Received by receipt date” and “covered contributions by due date” are separate report dimensions. Never count one advance receipt four times.
- Contribution shortfall is not bank balance. Never display “cash available” from contributions minus payouts unless opening balances, expenses, external cash and reconciliation are actually modelled.
- A completed member's collection number and historical payout amount are immutable through normal rearrangement.

## 6. Atomic operations and concurrency

**Approve receipt:** authorise → validate key and preview revision → lock selected obligations in deterministic order → verify scope and outstanding amounts → insert one receipt per real transfer and its allocations → append audit → commit. Use a guarded balance update or serialisable transaction plus retry; UI debouncing alone is not duplicate prevention.

**Bulk confirmation:** lock all selected obligations deterministically, revalidate every selected row and receipt grouping, then commit all or none (recommended, pending operator review). An overlapping concurrent submission must fail cleanly without partial duplicate approval. After timeout, lookup the idempotency result before offering retry.

**Advance:** lock eligible chronological obligations and receipt credit, skip settled periods, allocate using each period's snapshot amount, preserve residual credit only if approved. No unbounded generation or allocation beyond approved cycle boundaries; show unresolved surplus.

**Reverse:** lock original receipt/allocations or entitlement/payout, verify not already reversed, append reason-required reversal(s), derive new balances/statuses, audit in same commit. Distinguish correcting an allocation from cancelling an actual receipt.

**Payout:** lock entitlement/assignment, verify financial permission and expected share snapshot, prevent concurrent effective completion, append payout and lock/audit event. A shortage warning must be acknowledged under an approved shortage policy; confirmation never initiates a transfer.

**Rearrange:** lock affected slots/assignments and completion state; reject collected members; validate any split/recipient-count changes against policy; write assignment revisions and audit atomically. A payout confirmation racing a rearrangement must not both succeed on conflicting state.

**Schedule changes:** append a new version, preserve historical period/obligation snapshots, preview effects on future paid/advanced obligations and entitlements; reject unresolved adjustments rather than silently rewriting.

## 7. Constraints, indexes and safeguards

- Unique participant/period obligation; unique cycle/slot number; unique effective payout completion; unique idempotency scope/key; unique identity/business and group access grants.
- Check positive amounts, same-currency relationships and valid date ranges. Aggregate allocation limits require transaction logic; a row check alone cannot enforce cross-row sums.
- Index group/cycle/status/due date, member memberships, allocations by obligation/payment, payouts by entitlement, and audit group/member/actor/time.
- Financial FKs use RESTRICT, not cascading deletion. Remove/suspend/archive preserves history. Permit hard deletion only for explicitly empty unused drafts with no dependent records.
- No public audit editing, financial record DELETE endpoint, browser-supplied actor or authoritative browser totals.
- Secure headers, input/output escaping, request limits, CSRF protection appropriate to session design, same-origin checks, session expiry, rate limiting and non-leaking error responses.
- Least-privilege DB role, restricted audit/ledger writes and tested backups; application append-only controls are not a promise that a database superuser cannot tamper.
- CSV formula injection escaping, export scope checks, no secrets in logs/client, minimum necessary member data and documented retention/access policy.
- Database mutations, schema migrations and restores are outside this task; future implementation must verify dev/prod setup separately and obtain publishing consent.
