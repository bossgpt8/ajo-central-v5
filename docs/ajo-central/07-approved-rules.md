# Approved Remaining Rules

## Status and authority

The user approved the following rules together in the consolidated planning form. These are confirmed business policies, not recommendations. Together with the earlier confirmed decisions in `03-decisions-and-permissions.md`, they resolve the listed decision register. Where an older planning document says these particular policies are still open, this document supersedes that wording.

Approval of the form did not authorise implementation, publishing or a GitHub push. The existing screens remain local-only illustrative designs and do not yet demonstrate every policy below.

The user selected **verified email and password only** for sign-in. Do not add Google sign-in based on the form's earlier proposed default.

Specific group amounts, fee rates, dates, staff grants and the real owner's verified account are configured during setup, not inferred from examples. Owner nomination, working email access, successful backup restoration and production readiness remain release checks, not unanswered business-policy questions.

## 1. Small instalments and leftover fee kobo

For fee-first payouts, require the first gross portion to exceed the whole fee, so an actual positive payment reaches the member. For proportional fees, calculate the fee against cumulative gross portions using the group's rounding method, subtract fees already deducted, and take exactly the remaining fee on the final instalment. Reject any instalment with zero or negative cash payable. Never collect more than the agreed total fee. Before payouts begin, reject fee terms that leave no positive net payout.

## 2. Underpayments, corrections and bulk receipts

Record an unexpected underpayment as actual money received and unapplied credit; leave the contribution unpaid until fully covered. Applying existing credit is not a new receipt and requires confirmation. Correcting covered dates releases allocations to visible credit before reallocation. Cancelling a receipt recorded in error removes only its remaining effective effect and preserves its history; block cancellation if dependent uses have not first been corrected. Money genuinely received but returned needs a separate actual refund record, not an error cancellation. Apply the same distinction to payout corrections versus money actually returned. Bulk approval asks whether payments were separate receipts or one actual combined transfer; require reviewed member amounts that sum exactly and save the batch all-or-nothing.

## 3. Joining, rearrangement and agreed payouts

Fix expected member entitlements when the cycle starts. Permit owner-reviewed mid-cycle joining, schedule changes or rearrangement only after showing all affected obligations, funding periods, collection dates and expected payouts. The revised plan must preserve exact pot sharing and the group's equality rule without changing a fully paid member's entitlement. Preserve partly paid members' existing entitlement and payments. If a proposed change cannot pass these checks, do not apply it; offer joining the next cycle instead. Do not invent balancing payments or assume missing money has been received.

## 4. Departures, debts and cycle completion

The owner reviews each departure, future contributions and settlement separately. Only the owner may explicitly waive existing debt, with a reason and a separate adjustment; leaving alone never waives it. Before cancelling an unpaid departing member's entitlement, require a completed settlement and a revised plan preserving the remaining members' expected-pot shares and equality. Record the member as exited and settled, never falsely as collected. A partly paid departing member retains the remaining payout entitlement until fully paid. A cycle finishes only after every continuing recipient is fully paid and all approved pre-payout exits are settled; contribution arrears remain visible afterwards.

## 5. Suspension and moving between groups

Suspending a membership blocks new payouts but keeps scheduled contributions, existing debts, credits and history unless the owner separately approves a valid change. Owner approval is required to reactivate it. Moving to another group means reviewing departure from the old group and creating an independent membership in the new one. Never move old receipts, debts, payout history or credit automatically between groups.

## 6. Amount changes and historical corrections

The owner chooses the future effective date and whether already-paid future dates keep their old coverage or are adjusted. If adjusted from ₦2,000 to ₦2,500, show ₦2,000 held towards that date and ₦500 still required; the date is not fully paid until topped up. If adjusted down to ₦1,500, preserve the original receipt, cover ₦1,500 and release ₦500 as visible credit, not an automatic refund. Require an equal-payout impact review before applying either change. Only the owner may correct an old expected amount, with a reason and linked adjustment; never overwrite original records or silently change completed payouts.

## 7. Money and dates during a pause

If the owner keeps the dates, scheduled obligations continue becoming due. If the owner shifts future dates, move the reviewed future obligations and collection dates without creating extra obligations; preserve existing overdue dates. Keep already-paid future coverage attached to the same obligation when its date moves, with a before-and-after preview. While paused, allow recording actual incoming contributions, correcting errors and recording approved actual refunds, but block new payouts and cycle renewal. Resume requires owner review of dates and any funding or equality impact.

## 8. Unusual dates and active rule changes

For monthly dates such as the 31st, use the month's last day when necessary and return to the original day in later months. Do not automatically skip weekends or holidays; missed dates remain due. Reject duplicate custom dates. Every contribution period must fund exactly one planned pot; reject incomplete or overlapping funding windows until the owner revises the plan. Changes to schedules, fees, allocation or lock rules during a cycle require owner review of future effects, must preserve existing transactions and cannot unlock a member who has an unreversed payout. Preserve the already-agreed payout-reversal lock policy.

## 9. Staff permissions

Use the proposed access matrix: all staff access is limited to explicitly assigned groups and actions. The owner may separately grant group/member administration, number arrangement, receipt approval, contribution reversal, payout confirmation, payout reversal, reports, exports and activity viewing. Only specifically authorised admins, not restricted staff, may confirm contribution-shortfall payouts. Financial policy decisions, late-join exceptions, departures, debt waivers, cycle renewal and ownership changes remain owner-only. Staff cannot manage other staff unless explicitly delegated, cannot grant powers they do not hold, and cannot remove the last owner. No staff override of a blocking overdue-fee rule is implied.

The specific owner-only approval requirements in sections 4, 5, 7 and 8 take precedence over a general group/member administration grant.

## 10. Exports, backups and record retention

Exports require a separate permission and include only authorised groups. Only the owner may authorise a backup restore, after a verified backup and a maintenance window; restore must not silently replace newer financial records. Require a documented backup process and a successful test restore before launch. Keep financial and audit history with no ordinary delete controls or automatic deletion. Limit stored personal details to what the operator needs. Any later deletion or retention-policy change needs owner review of applicable record-keeping and privacy obligations.

## 11. First owner and account recovery

Invite-only access: the first person who signs up must not automatically become owner. Before launch, explicitly nominate and verify the owner's account, using separate development and production setup. Only the owner can grant ownership to another verified account; protect the last active owner. Use the managed sign-in provider's account-recovery process, never a shared password or a public owner-reset link. Confirm that the operator can access the chosen email or Google account before launch.

The final sign-in selection in section 12 limits this approved onboarding requirement to email; mentioning a Google account in the proposed onboarding text does not enable Google sign-in.

## 12. Sign-in selection

Verified email and password. Google and other social sign-in methods are not approved.

## Completion boundary

All questions listed in the consolidated form have been answered. The next step is separately authorised implementation against these policies and the acceptance roadmap. Do not describe the app as implemented, secure, persistent, backed up or published until those capabilities have actually been built and verified. No transfer of real money or automatic message sending is authorised.
