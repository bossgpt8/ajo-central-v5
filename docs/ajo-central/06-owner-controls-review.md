# Updated Owner Controls — Design Review

This file records the design review that preceded implementation. The blue-and-white previews remain visual references only; the live application is implemented separately and does not read or write their illustrative data.

## Where to begin

### 1. Create/Edit Group

Review the owner-controlled choices:

- Contributions and collections on the same schedule or separate schedules, with contribution dates mapped to each expected pot.
- Equal payouts measured before fees or after fees.
- Exact whole-kobo pot shares are required: if a pot cannot split equally, the owner must adjust the plan before starting. Percentage-fee rounding is a separate owner choice per group: nearest kobo with halves up, always down, or always up, with no automatic default.
- Fixed or percentage organiser fees, collected separately or deducted from payouts, once per cycle or every contribution period.
- Individual fee exceptions with an equality check, not an automatic balancing payment.
- Newly agreed policy: after-fee equality includes all organiser fees, including those collected separately. Show cash paid and the member's benefit after all fees separately; the current previews do not yet demonstrate the separate-fee calculation.
- Newly agreed policies: the owner sets separately collected fee due-date rules and whether overdue fees block collection per group. Allowing collection does not cancel the fee debt. These controls are not yet demonstrated in the current previews.
- Newly agreed policy: the owner decides recurring organiser fees for each late joiner, subject to the group's equality rule.
- Advance payments covering the oldest unpaid dates or operator-selected eligible dates.
- Full payouts or instalments, when collection numbers lock, and what happens to locks after payout reversals.
- Newly agreed policy, not yet shown in the payout preview: the owner chooses per group whether fees come from the first instalment or are spread proportionally.
- Future contribution-amount changes, including the owner's choice for prepaid dates.

Example fee amounts and selected settings are illustrative. Choosing an option in a preview does not establish a live group policy or change another preview screen.

### 2. Group Details

Review the pause-date choices, cycle-renewal review and unused-credit decisions.

A cycle finishes only after all continuing recipients have fully collected and all approved pre-payout exits are settled. Exited and settled is not falsely labelled Collected. The owner must review and start the next cycle. Existing debts and unused credit remain visible and are not cleared by renewal.

Approving a refund is different from recording a refund that was actually paid outside the app. Credit must not disappear at approval time.

### 3. Add/Edit Member

Review the owner decisions for:

- Joining the current cycle, owing from the cycle start or joining date, and whether overdue amounts must clear before collection.
- Approving a departure and deciding remaining contributions for someone who already collected.
- Reviewing payments, credit, debts and a proposed settlement for someone leaving before collecting.

Future scheduled contributions should not be presented as already overdue. Existing records remain intact. A settlement review is not permission to silently alter other members' payouts.

### 4. Advance Payment

Review the allocation mode, eligible unpaid dates, whole-period coverage, remainder credit and earliest unpaid date. Already-paid dates are skipped. One actual receipt can cover several periods without becoming several receipts or generating fees per receipt.

### 5. Payouts and Collection Numbers

Review full-payment and instalment scenarios, remaining balances, owner/authorised-admin shortfall acknowledgement, member-specific clearance restrictions, event history and locking.

Part payment must not complete a member's payout or the cycle. Reversing a record is not proof of money being returned. Changing collection numbers must not create a second entitlement or silently make member payouts unequal.

## Approved policies still needing implementation

All the previously listed policy cases have now been answered in the consolidated form. See `07-approved-rules.md` for the exact approved wording covering instalment fee allocation, corrections and refunds, underpayments, joining and departure fairness, top-ups and credit, pauses, calendar edge cases, permissions, backups and owner onboarding.

Verified email and password is the approved sign-in method. The preview's login entry is still not real authentication.

Existing screens may still show these cases as pending because they have not yet been revised to implement the newly approved policies. That is a design/implementation gap, not an unanswered business question. No live behaviour is implied by this document update.

## What this approval would mean

The policy form confirms the rules, not implementation or release. Live implementation, publishing, a GitHub push and sending messages were not authorised by that form.
