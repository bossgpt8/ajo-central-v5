# AJO CENTRAL — Product and Design Plan

Current policy status: the user has now approved the remaining rules in `07-approved-rules.md`. That document and the resolved register in `03-decisions-and-permissions.md` supersede any earlier open-policy wording below. The live application has not been built. Sign-in is verified email and password only.

**Smarter Ajo Management.**

**Status:** Planning and illustrative designs only. No live authentication, money movement, bank connection, database or message sending has been implemented. Review this package before authorising a phased application build.

## 1. Who this is for

An older Nigerian Ajo business operator manages several independent groups, often on a phone. She needs to answer “Who owes today?”, “Who collects next?” and “Have I recorded this correctly?” without interpreting complex financial language. Additional administrators and group-restricted staff support her.

The goal is a complete, reliable business application eventually, not a permanent mock-data dashboard. This task deliberately produces the plan and designs first, as requested.

## 2. Rules already confirmed

- Each group has one contribution amount applying equally to its members for the applicable schedule version.
- Contribution amounts may change during an active cycle with owner review. For each change, the owner chooses whether prepaid future dates remain fully covered at the old amount or are adjusted to the new amount. Require a future effective period and preview affected obligations, prepaid coverage, any top-up or credit and expected-payout/equality effects before approval. Preserve original receipts and prior records through linked adjustments; never silently reprice or automatically refund. The detailed treatment of decreases and newly required top-ups under the full-contribution rule still needs an approved example.
- The owner sets advance-payment allocation rules per group: oldest unpaid dates first, or authorised operator selection of eligible unpaid dates. Always skip paid dates, preview the exact allocation, settle only full contributions and preserve any unused credit. Date selection does not grant permission to approve receipts.
- The owner sets organiser fees per group, choosing a fixed amount or a percentage of each member's scheduled payout; separate collection or payout deduction; and once per member per cycle or every contribution period. Fees follow the chosen cycle/period basis, not receipt count: an advance covering several periods must not create extra fees merely because of how payments are recorded. The owner may make individual fee exceptions; show and audit each exception separately from the group rule. Show fees explicitly and, for deductions, show gross payout, fee and net amount received. Validate exceptions against the group's chosen before-fee or after-fee equality rule; no fee amount or percentage has been approved.
- The owner chooses per group whether contributions and collection turns follow the same schedule or separate schedules. Preview the contribution dates included in each turn's expected pot, without omissions or double counting, and validate equal member payouts before activation.
- Collection numbers are assigned manually and can be shared by multiple members.
- Members sharing one collection number split that round's **expected contribution pot equally**.
- Everyone must receive equally. The owner chooses per group whether equality is measured before fees or after fees. Collection arrangements and fee exceptions must satisfy that choice, not merely split each turn equally. Do not invent balancing payments or rewrite completed payouts to satisfy it.
- A savings cycle finishes after every member has collected once. Outstanding contributions remain recorded; cycle completion does not forgive debts or automatically start a new cycle.
- Each new cycle requires owner review and an explicit start action. Preview members, collection order, dates, contribution amount and fees before activation. Preserve completed-cycle history and show old unpaid balances and unused credit separately; starting a cycle does not automatically transfer or settle either.
- Extra contribution money stays as visible credit towards the member's next contribution. Record the full receipt and show the unused balance separately; do not count that balance as another receipt when applied later.
- At cycle end, the owner decides each unused-credit case: carry forward into that member's next cycle in the same group, or record a refund paid outside the app. Keep the credit visible pending a decision and settlement. Carry-forward must link the original credit to the next-cycle balance without counting fresh income; refund approval is not proof of payment. No automatic carry-forward, cross-group transfer or refund.
- Contributions must be paid in full; partial contributions are not allowed. Unused credit does not settle a period until its full amount is covered. Any handling of an unexpected underpayment must preserve the actual receipt without treating it as an approved partial contribution; that exception policy remains open.
- The expected pot is not reduced because some contributions arrive late. Late amounts remain outstanding.
- The owner and specifically authorised admins may record payouts while contributions remain outstanding, after acknowledging a clear shortfall warning. Other staff may not. Recording the payout does not clear the arrears or initiate a money transfer.
- Example: 10 memberships × ₦5,000 = ₦50,000 expected for a round. Two recipients share ₦25,000 each even if only ₦40,000 was received. The ₦10,000 outstanding is shown separately.
- This records money already received or paid outside the app. Confirmation does not make a transfer.
- The owner chooses per group whether payouts must be paid in full or may use instalments. When enabled, record each actual payment, show the remaining balance and mark the payout complete only when fully paid. This does not permit partial contributions. The owner also chooses whether collection numbers lock after the first payout payment or only after full payment. Any permitted move must preserve the original entitlement and payment history, not grant another payout. Fee handling across instalments remains open.
- Financial history is preserved. Corrections use reason-required reversals and auditable replacement records.
- Completed recipients cannot be moved in ordinary collection rearrangement.
- When pausing a group, the owner chooses whether future contribution and collection dates remain unchanged or shift forward. Preview affected dates before confirmation and audit the choice. Preserve past payments and existing debts. If pause duration is not yet known, shifting requires a dated preview before resuming; do not invent a duration or silently reallocate funded future periods.
- The owner chooses each group's reversal-unlocking rule: keep the collection number locked pending explicit owner approval, or unlock when no recorded payout remains after reversals. Reversing one instalment must not trigger the latter rule if another unreversed payout payment remains. Preserve all original and reversal records; a reversal is not proof of returned money.
- The same person can have independent memberships in different groups.
- A member may leave before the cycle finishes only with owner approval. Preserve their history and outstanding debts. If they have already collected, the owner decides for that departure whether remaining cycle contributions are still owed. If they have not collected, the owner reviews contributions paid, credit, debts and any proposed refund and decides each settlement. Preview and audit explicit decisions without erasing original obligations or receipts; record actual refunds paid outside the app separately from settlement approval. Permission to leave alone cancels nothing and triggers no refund or transfer. Existing-arrears waiver authority and the funding/equal-payout and cycle-completion effects of departures still require explicit policies.
- New members may join an already-started cycle. The owner chooses during enrolment whether contributions are owed from the cycle's start or only from the joining date, with a preview of the dates and total owed before confirmation. The owner also decides for each late joiner whether overdue contributions must be cleared before collecting; allowing collection does not cancel the debt. Future contributions remain due on their scheduled dates. Any schedule or entitlement adjustments needed to preserve equal payouts remain undecided. Do not silently backdate debt or change completed payouts.

The uploaded brief is the baseline for all other requirements. Recommendations below are not treated as approved policies.

## 3. Design principles

**Brand colours:** blue and white, as requested by the operator. Primary actions, navigation and brand accents use blue; surfaces use white. Green, yellow and red remain reserved for meaningful status indicators rather than the brand palette.

1. **Readable first:** body copy at least 16px, preferably 18px in daily tasks; familiar words, strong contrast, readable Naira amounts.
2. **Easy to touch:** at least 44px touch targets, preferably 48px; labelled controls rather than icon-only commands.
3. **Few competing actions:** today's work leads; long-term totals and administration remain discoverable without dominating.
4. **Money direction is explicit:** “Money received from Sarah” versus “Money paid to Sarah.” Both modules retain the requested “Mark as Paid” button, but confirmation wording removes ambiguity.
5. **Colour is supplementary:** Paid, Due, Overdue, Advance covered and Reversed have written labels and icons, never colour alone.
6. **Confirm once, clearly:** amount, member, group and dates are visible before approval; bulk selection is explicit.
7. **No unnecessary motion:** no autoplay animation or decorative transitions; respect reduced-motion preferences.
8. **One consistent structure:** mobile Home / Groups / Payments / Collections / More; desktop labelled sidebar. More exposes reports, activity, people, staff and settings.
9. **Recoverable forms:** inline errors retain entries; destructive and financial actions have cancellation paths; live forms will prevent repeated submissions.
10. **Honest previews:** illustrative data and local-only effects are labelled. Refresh resets prototype changes; no simulated secure access is presented as real authorisation.

## 4. Navigation and screen inventory

Each page has both mobile and desktop layouts. The canvas presents both widths of the same responsive component. Prototype URLs are not the eventual application's route contract.

| # | Screen | Proposed application route | Purpose and essential actions |
|---|---|---|---|
| 1 | Login | /login | Invite-only sign-in, recovery, session-expired and suspended-account guidance. Preview entry is explicitly not authentication. |
| 2 | Dashboard | / | Today's work, active groups, scoped member/membership counts, expected/received/outstanding amounts, confirmed payouts, upcoming collections, activity and four quick actions. |
| 3 | Groups | /groups | Search and filter groups; create, open and distinguish draft, active, paused, closed and archived. |
| 4 | Create/Edit Group | /groups/new; /groups/:id/edit | Name, description, uniform amount, cadence, start/end rules, preview dates, future effective changes and lifecycle confirmations. |
| 5 | Group Details | /groups/:id | Group-specific summary, rules, membership counts, next collection, financial totals and links to its workflows. |
| 6 | Group Members | /groups/:id/members | Search memberships; add existing/new person; suspend, reactivate, remove and transfer through explicit history-preserving review. |
| 7 | Add/Edit Member | /members/new; /members/:id/edit | Name, phone, optional address/notes; group-specific join date and number; edit person versus membership separately. |
| 8 | Collection Number Management | /groups/:id/collection-order | Assign, move, swap and share numbers manually; preview changes and show collected members locked. |
| 9 | Contribution Payment Centre | /payments | Group/date/member/status filters; unpaid, paid, overdue and advance-covered obligations; full-contribution validation, separate unused credit, individual and selected bulk confirmations. |
| 10 | Advance Payment Entry | /payments/advance | One actual receipt, owner-configured oldest-first or operator-selected eligible-period allocations, covered dates, unused credit and next unpaid date preview. |
| 11 | Contribution History | /payments/history | Original receipts, allocations, approver, time, remaining credit, reversals and reason-required correction. |
| 12 | Collection Calendar | /collections/calendar | Date-ordered next turns grouped by collection number; independent member completion states; group/date filtering. |
| 13 | Payout Management | /collections/payouts | Per-member expected share, funding warning, full-payment or owner-enabled instalment recording, payment history and remaining balance, clear confirmation and reason-required revoke. |
| 14 | Member Profile | /members/:id | Person details and independent memberships, amounts owed, receipt allocations and payout histories. |
| 15 | Financial Reports | /reports | Received, outstanding, advance, confirmed/pending payout, group and member reports; group/member/date/status filters; CSV and print. |
| 16 | Activity History | /activity | Search/filter actor, action, date, group, member and old/new values; read-only financial and administrative accountability. |
| 17 | Administrator Management | /administrators | Owner/admin/staff access, group assignments, invitations, permission changes, suspension/removal and protected owner controls. |
| 18 | Settings | /settings | Business name, NGN, Lagos timezone, date format, security, notifications, backup/export and consent-based copyable WhatsApp templates. |
| Extra | Interface States | Design reference only | Loading, empty, error/retry, validation, denied, confirmation and success examples. |

## 5. Main operator journeys

### Record one contribution
Open Payments → choose group and due date → find member → Mark as Paid → review money received, amount and period → confirm → see Paid, approver and receipt link. Cancel changes nothing. A stale or already-paid record is refreshed rather than approved twice.

### Record selected payments together
Filter the intended obligations → select exact rows → review every selected member/date and combined amount → confirm once → see per-record results. No “approve all” action without explicit selection. Whether several rows represent distinct receipts or one actual receipt must be captured; bulk UI must not invent bank transfers.

### Record an advance
Choose Daily Savers, Sarah and ₦8,000 received at ₦2,000 per day → apply the owner's group allocation rule (oldest unpaid first or operator-selected eligible dates) → preview four fully covered unpaid dates, skipping paid dates → confirm once → one receipt with four allocations. Show the earliest remaining unpaid date. Non-divisible receipts cover full contributions only, retaining the remainder as visible credit; never count that credit as another receipt.

### Arrange collections
Open a group's collection order → select an uncollected membership → enter a number or choose swap → review affected slots, recipients, dates and shares → confirm with audit entry. Completed membership remains locked. Sharing does not merge people or their histories.

### Confirm a payout
Open next collection → identify the member within the shared slot → review amount paid and remaining balance → confirm the actual external payment. Full-payment groups require the entire outstanding payout. Instalment-enabled groups record each payment separately and show Partly paid until the full amount is paid. Apply the owner's group setting to lock the collection number after the first payment or after full payment. Fully paid recipients are complete and locked. Another recipient in the same slot remains independent. Never mark an instalment as full collection, count it twice in reports or create a second entitlement through a permitted move.

### Correct a mistake
Open the original receipt/allocation or payout → Revoke → enter a required reason → review exactly which records will change → confirm → original remains visible with reversal record, actor/time and recalculated status. Reversing a record is not a bank refund.

### Change a group's future rules
Open Edit Group → adjust amount/cadence → choose future effective period → owner chooses whether prepaid future dates retain old coverage or follow the new amount → review preserved records and proposed obligations, coverage adjustments and payout impacts → confirm. Enforce the group's equality rule and preserve completed payouts. Record explicit linked adjustments; no silent reallocation, retrospective edits or automatic refunds. Unapproved adjustment edge cases must be explained and blocked rather than guessed.

### Restrict staff
Owner opens Administrators → selects staff member → grants particular actions and groups → reviews access → confirms. Restricted staff sees only allowed groups. A later server must reject direct API access too, including reports, exports and aggregates; hiding controls is not security.

## 6. Illustrative scenarios

### Market Women Weekly
Ten memberships, ₦5,000 contribution, five numbered turns with two recipients each. For a selected illustrative round: expected ₦50,000, received ₦40,000, outstanding ₦10,000. Two recipients each have ₦25,000 expected. A shortfall is a contribution-receipts warning, **not** a claim about available bank cash; external balances are unknown.

Five turns and one contribution period per turn are an illustration, **not a confirmed universal cycle rule**. With constant membership and two recipients each round, each member would contribute ₦25,000 over five rounds and receive ₦25,000 once before fees. Unequal recipient counts break that equality and need explicit operator approval.

### Daily Savers
₦2,000 daily per membership. Sarah's one ₦8,000 receipt covers four eligible unpaid periods. A second receipt or a reversal is a separate event. Preview fixtures should show the next unpaid date and demonstrate skipping an already-paid period.

## 7. Review gates

1. Review architecture, screen coverage and open decisions.
2. Walk through the mobile prototype with the primary operator; record confusing terms and steps. Suggested tasks: locate who owes, record one receipt, record ₦8,000 advance, find the next recipients, correct a mistake.
3. Resolve financial policies in the decision register before building their live logic.
4. Approve the screen direction and first implementation phase.
5. Build and verify each of eight phases. Design approval is not permission to publish, send messages, move money or modify production data.

## 8. Scope boundaries

No member self-service portal, compulsory payment gateway, automatic bank detection, automatic WhatsApp sending or app-driven transfers. Optional future services must not block the core manual operation. CSV/print and backup designs do not imply a tested restore capability; the eventual application requires an actual restore drill.
