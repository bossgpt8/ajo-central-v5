# Decisions and Permissions

## 1. Confirmed versus proposed

“Confirmed” means the user answered directly or the uploaded brief requires it. “Recommended” is a proposal for review. “Open” must not be converted into implemented policy by assumption.

**Current status:** all listed policy questions have now been answered. The consolidated answers in `07-approved-rules.md` and the resolved register below supersede older open-policy wording. Implementation, publishing and pushing to GitHub were explicitly excluded from the form approval.

### Plain-language questions to review first

The remaining questions were answered together, as the user requested. The following examples describe earlier design-review topics; the latest approved wording governs any differences.

1. **Equal payouts — confirmed.** Everyone must receive equally, with the owner choosing per group whether to measure equality before or after fees. Show both gross and net amounts and reject arrangements or fee exceptions that conflict with that choice; do not invent balancing payments.
2. **Cycle completion and renewal — confirmed.** A cycle finishes after every member has collected once. The owner reviews members, collection order, dates, contribution amount and fees before explicitly starting the next cycle. Preserve history, outstanding contributions and unused credit; no automatic renewal.
3. **Extra money and full contributions — confirmed.** If a member owes ₦5,000 and sends ₦5,500, record the full receipt and retain ₦500 as visible credit towards their next contribution. Partial contributions are not allowed; credit alone does not settle the next period unless it covers the full amount.
4. **Joining and leaving halfway.** Joining is allowed, with owner choices for contribution start and overdue-clearance requirements. Leaving requires owner approval. For a departing member who already collected, the owner separately decides whether remaining cycle contributions are still owed. If they have not collected, the owner decides each settlement after reviewing payments, credit, debts and any proposed refund. Permission to leave alone does not forgive debt or trigger a refund; funding/equality adjustments remain open.
5. **Payouts with outstanding contributions — confirmed.** The owner and specifically authorised admins may record these payouts after acknowledging a clear shortfall warning. Other staff may not; outstanding contributions remain owed.

The detailed register below is for reviewing these policies precisely before implementation. No unanswered option is treated as permission.

| ID | Status | Decision | Design/implementation consequence |
|---|---|---|---|
| C01 | Confirmed by user | Shared recipients split the round's pot equally. | Show group pot, recipient count and independent share. |
| C02 | Confirmed by user | Use expected contributions, not actual receipts, for the pot. | Show receivables separately; don't shrink scheduled payouts when someone pays late. |
| C12 | Confirmed by user | Everyone must receive equally; the owner chooses per group whether equality is measured before or after fees. | Validate member payouts across the arrangement and fee exceptions against that explicit choice, not only within shared turns. |
| C13 | Confirmed by user | A savings cycle finishes after every member has collected once. | Track completion per recipient, including members sharing a turn; an instalment is not a completed payout. Preserve outstanding contributions; do not automatically renew. |
| C14 | Confirmed by user | Keep extra contribution money as visible credit towards the member's next contribution. | Preserve the full receipt, show applied and unused amounts separately, and never count later credit application as fresh money received. |
| C15 | Confirmed by user | Require full contributions; partial contributions are not allowed. | Validate whole-period settlement and keep insufficient credit separate. Do not mark an underpaid period as Paid. |
| C16 | Confirmed by user | The owner and specifically authorised admins may record payouts while contributions are outstanding. | Require shortfall-warning acknowledgement and appropriate group access. Do not extend this permission to other staff or clear arrears. |
| C17 | Confirmed by user | New members may join the current cycle. | Support mid-cycle enrolment, subject to explicit debt, collection and equal-payout rules; permission to join does not approve backdated obligations or altered completed payouts. |
| C18 | Confirmed by user | The owner decides when adding a late joiner whether contributions are owed from the cycle's start or their joining date. | Require an explicit owner choice, preview dates and amount owed, and audit the confirmed choice. Do not infer permission for admins or arbitrary debt waivers. |
| C19 | Confirmed by user | The owner decides for each late joiner whether overdue contributions must be cleared before collecting. | Save and audit the owner’s explicit choice; enforce it at payout confirmation alongside normal payout permissions. Allowing collection preserves the outstanding debt; it does not delegate this policy choice to admins. |
| C20 | Confirmed by user | The owner chooses per group whether contributions and collection turns use the same schedule or separate schedules. | Preview contribution periods mapped to each expected pot, prevent omissions or double counting, and validate equal member payouts. Do not infer permission for other roles to choose these rules. |
| C21 | Confirmed by user | The owner sets organiser fees per group: fixed amount or percentage of each member's scheduled payout; separate collection or payout deduction; once per member per cycle or every contribution period. The owner may make individual fee exceptions. | Itemise fees and reserve fee-setting and individual exceptions to the owner. Calculate fee occurrences by cycle/period, never receipt count. Show gross, fee and net amounts, audit exceptions and enforce the group's chosen equality basis. No amount or rate is approved. |
| C03 | Confirmed by user | Plan everything and designs first; settle all remaining rules before building. | No live application build until the remaining policies have been agreed. |
| C34 | Confirmed by user | If a pot cannot split exactly equally, adjust the plan before starting. | Require exact shares in whole kobo before cycle activation. Do not round one recipient's share up or down. For example, ₦10,000 shared by three is invalid as-is; the owner must review a revised plan. |
| C35 | Confirmed by user | The owner chooses the percentage-fee rounding rule per group: nearest kobo with exact halves rounded up, always down, or always up. | Require an explicit group rule with no automatic default and show the rounded fee before confirmation. For a calculated ₦15.015 fee, the approved methods give ₦15.02, ₦15.01 and ₦15.02 respectively. Fee rounding does not permit unequal pot shares or bypass the group's equality rule. |
| C36 | Confirmed by user | The owner chooses per group whether payout fees are deducted from the first instalment or spread proportionally across instalments. | Preview each instalment's gross portion, fee and actual cash payment separately. Illustrative approved comparison: ₦25,000 gross, ₦500 total fee, two equal gross portions gives cash payments of ₦12,000 then ₦12,500 with fee-first, or ₦12,250 twice with proportional fees. No live fee amount is established by this example. Small-instalment and final-kobo handling still need confirmation. |
| C37 | Confirmed by user | Count all organiser fees, including separately collected fees, when checking after-fee payout equality. | Compare each member's gross payout less all applicable organiser fees, without double-counting deductions. ₦25,000 gross less ₦500 versus ₦1,000 in separate fees leaves ₦24,500 versus ₦24,000 and fails after-fee equality. Before-fee equality still compares gross payouts. Keep fee amounts due and actual fee receipts distinct; nonpayment does not silently change the agreed equality basis. |
| C38 | Confirmed by user | The owner sets the due-date rule for separately collected organiser fees per group. | Require explicit owner-reviewed due dates for the group's chosen fee recurrence. Keep fee dues separate from contribution obligations and actual receipts. Apply the separate overdue-fee payout rule in C39. |
| C39 | Confirmed by user | The owner chooses per group whether overdue organiser fees block a member's payout. | Require an explicit choice between clearing overdue fees before collection and allowing collection with the fee debt preserved. Do not infer a fee waiver or permission to bypass a blocking policy from ordinary payout or contribution-shortfall permissions. |
| C40 | Confirmed by user | The owner decides recurring organiser fees for each late joiner. | Review the specific chargeable periods and total separately from contribution-start and clearance decisions. Audit the owner's choice and enforce the group's equality rule; do not assume fees start with contributions or the joining date. |
| C41 | Confirmed by user | All eleven written policy sections in the consolidated form were approved as supplied. | Implement the exact rules in `07-approved-rules.md`, including their constraints and owner-only approvals. The updated cycle-completion rule handles settled pre-payout exits without falsely marking them as collected. This approval does not authorise building or release. |
| C42 | Confirmed by user | Sign-in is verified email and password only. | Invite-only application grants, explicit verified first-owner setup and managed-provider recovery. Do not enable Google or infer ownership from registration order. |
| C04 | Required by brief | Manual bank-independent approvals and explicit confirmation. | No payment gateway requirement, automatic detection or transfers. |
| C05 | Required by brief | Multiple people may share one manually assigned number. | No forced numbering; no uniqueness constraint on slot assignments alone. |
| C06 | Required by brief | Collected membership cannot normally move. | Locked control and clear reason, independent of other members in same slot. |
| C07 | Required by brief | Immutable financial history and reason-required reversals. | Preserve originals; add linked reversal events and actor/time. |
| C08 | Required by brief | One actual advance receipt can fund many eligible periods. | One receipt, allocations following the owner-approved group rule, skip paid periods. |
| C09 | Required by brief | Future changes do not silently rewrite history. | Effective-date preview and versioned terms. |
| C10 | Required by brief | Independent memberships; owner/admin/restricted staff. | Group-specific histories and server-enforced scoped access later. |
| C11 | Required by brief | NGN and Africa/Lagos defaults; custom schedules. | Integer kobo and timezone-aware custom dates/intervals. |
| C22 | Confirmed by user | A member may leave before the cycle finishes only with owner approval. | Preserve history and outstanding debts. Do not infer permission to refund money, cancel future obligations or alter payout rights from approval to leave. |
| C23 | Confirmed by user | For each departing member who already collected, the owner decides whether remaining cycle contributions are still owed. | Require and audit a separate owner decision with an obligation-impact preview; preserve original records. Do not treat departure approval as automatic cancellation or infer authority to erase existing arrears. |
| C24 | Confirmed by user | The owner decides each settlement for a member leaving before collecting. | Review contributions paid, credit, debts and any proposed refund; audit the approved settlement. Record refunds actually paid outside the app separately. No automatic refund or transfer, and no silent history deletion. |
| C25 | Confirmed by user | The owner chooses per group whether payouts must be full or may use instalments. | Record each actual payment and remaining balance; complete the payout only when fully paid. Enforce normal payout permissions and shortfall rules. Partial contributions remain disallowed. |
| C26 | Confirmed by user | The owner chooses per group whether collection numbers lock after the first payout payment or only after full payment. | Enforce the chosen threshold independently of payout completion. Preserve payment history and original entitlement through any permitted move; never create a second payout. Changing the setting after payments begin still needs explicit safeguards. |
| C27 | Confirmed by user | The owner chooses per group whether reversals keep the number locked pending owner approval or unlock it when no recorded payout remains. | Preserve history and enforce the explicit group rule. Reversing one instalment is insufficient for automatic unlocking if another unreversed payout payment remains. A reversal does not prove funds were returned. |
| C28 | Confirmed by user | The owner chooses when pausing whether future contribution and collection dates stay unchanged or shift forward. | Preview and audit the choice and affected dates. Preserve past payments and existing debts; do not infer authority for other roles to choose the date policy. |
| C29 | Confirmed by user | The owner sets each group's advance allocation rule: oldest unpaid dates first or authorised operator-selected unpaid dates. | Preview exact dates and amounts, skip paid periods, settle full contributions only and retain unused credit. Date selection does not confer receipt-approval authority. |
| C30 | Confirmed by user | The owner decides each unused-credit case at cycle end: carry into the member's next cycle in the same group or refund outside the app. | Preserve the visible balance until an explicit decision and settlement. Audit linked carry-forward without fresh receipt income; distinguish refund approval from actual external payment. No automatic or cross-group transfer. |
| C31 | Confirmed by user | The owner reviews and explicitly starts each new cycle. | Preview members, collection order, dates, contribution amount and fees. No automatic renewal; preserve prior history and keep unpaid balances and unused credit visible and separate. |
| C32 | Confirmed by user | Allow owner-reviewed contribution-amount changes during an active cycle. | Require a prospective effective period and preview future obligations, advances and payout impacts. Preserve past records and original receipts; enforce the group's equality rule. No automatic repricing or refunds are approved. |
| C33 | Confirmed by user | For each amount change, the owner decides whether prepaid future dates retain old fully covered amounts or are adjusted to the new amount. | Require an explicit choice and before/after preview, preserving original receipts through linked adjustments. Do not infer automatic refunds or silently change completed payouts. |

## 2. Resolved policy register

All D01–D22 policy questions are resolved by the user's answers. “Resolved” describes agreement, not a capability already built or tested.

| Decision | Approved resolution | Approved detail |
|---|---|---|
| D01 | Continuing recipients must fully collect; approved pre-payout exits must be settled. Owner reviews and starts renewal; preserve debts and credit. | Approved rules section 4 and earlier renewal decisions. |
| D02 | Owner selects same or separate schedules. Map every period to exactly one pot; reject incomplete or overlapping windows. | Section 8 and earlier cadence decision. |
| D03 | Owner chooses before-fee or after-fee equality. After-fee equality counts all applicable fees, including separate fees. | C12/C37 and section 3. |
| D04 | Require exact whole-kobo pot shares; owner revises an invalid plan before activation. | C34. |
| D05 | Apply the owner's approved fee settings, rounding, due dates, overdue-fee restrictions and late-join decisions. Enforce positive cash payments and exact total fee allocation. | C21/C35–C40 and section 1. |
| D06 | Underpayments become actual receipts with unapplied credit, not partly paid contributions. Full coverage requires confirmation. | Section 2. |
| D07 | Owner chooses same-group carry-forward or actual external refund; retain credit until settled and never count it as fresh income. | Earlier credit decisions and section 2. |
| D08 | Apply the owner's oldest-first or selected-unpaid-date rule; corrections release allocations to credit before reviewed reuse. | Earlier allocation decision and section 2. |
| D09 | Owner reviews all joining impacts; preserve paid/partly paid entitlements and exact expected-pot equality. Refuse invalid changes and offer the next cycle. | Section 3. |
| D10 | Separate departure, future obligations, debt waivers and settlements. Retain part-paid entitlements; independently review any group transfer. | Sections 4 and 5. |
| D11 | Owner or explicitly authorised scoped admins may acknowledge contribution-shortfall payouts; not restricted staff. Fee-clearance and suspension blocks still apply. | Earlier shortfall decision and sections 5 and 9. |
| D12 | Preserve the approved reversal-unlocking rule and distinguish record errors from actual funds returned. Active policy changes cannot bypass locks. | Sections 2 and 8 and earlier reversal-lock decision. |
| D13 | Snapshot expected entitlements at cycle activation; apply only reviewed valid changes preserving completed and partly paid entitlements. | Section 3. |
| D14 | Owner chooses effective date and prepaid treatment. Show explicit top-up or released credit with linked adjustments, not rewritten receipts. | Section 6. |
| D15 | Keep-dates pauses continue accrual; shifted dates preserve obligation identity and funded coverage. Allow receipts/corrections/approved actual refunds, block payouts and renewal; owner reviews resume. | Section 7. |
| D16 | Use last day for a missing monthly anchor, returning to the anchor later. Do not skip holidays/weekends; retain missed dues and reject duplicate dates. | Section 8. |
| D17 | Apply owner-selected payout, lock and fee-allocation settings; preserve partly paid exit entitlements and require positive cash instalments. | Sections 1, 4 and 8. |
| D18 | Distinguish allocation correction, erroneous receipt cancellation, actual refund and payout funds returned; block corrections with unresolved dependencies. | Section 2. |
| D19 | Explicitly choose separate receipts or one combined transfer; validate the exact reviewed member breakdown atomically. | Section 2. |
| D20 | Only the owner may correct historical expected amounts or waive existing debt, using reasoned linked adjustments. Never silently rewrite completed payouts. | Sections 4 and 6. |
| D21 | Separate scoped export grant, owner-authorised verified restore, documented backup/test-restore release gate, no routine financial/audit deletion and owner-reviewed retention changes. | Sections 9 and 10. |
| D22 | Verified email and password only, invite-only access, explicitly nominated verified owner and managed recovery. Verify real email access before launch. | Sections 11 and 12. |

### Historical design-review questions

The table below preserves the earlier questions and recommendations for traceability only. Its “open”, “blocked” and “proposed” wording describes the earlier review state, not current policy. Use the resolved register above and `07-approved-rules.md` for implementation.

These are review questions, not hidden defaults. The prototype may illustrate one scenario while visibly labelling it as illustrative.

| ID | Question to settle | Recommendation, not approval | What remains blocked |
|---|---|---|---|
| D01 | Resolved: a cycle finishes after every member collects once; the owner reviews and starts each new cycle. | Preview all turns and the planned final date; actual completion requires every recipient's completed payout. New-cycle activation requires owner review of members, order, dates, amount and fees. Preserve arrears and credit separately. | Mid-cycle membership and departure effects on cycle completion remain under D09/D10; never auto-renew or silently transfer balances. |
| D02 | Resolved: the owner chooses the same or separate contribution and collection schedules per group. | Explicitly map contribution periods to each expected pot and preview dates, amounts and member shares. Reject arrangements that violate equal payouts; do not silently truncate or double-count periods. | Irregular final periods, calendar edge cases and changes to active schedules still require explicit handling under D15/D16 and prospective-change safeguards. |
| D03 | Resolved: everyone must receive equally; the owner chooses before-fee or after-fee equality per group. | Show each member's gross payout, fees and net amount before activation. Reject arrangements and fee exceptions that violate the selected equality basis. | Do not invent balancing payments or rewrite completed payouts. Mid-cycle changes still require an explicit equal-payout adjustment policy. |
| D04 | Resolved: adjust the plan before starting if the pot cannot split exactly equally. | Validate exact whole-kobo shares before activation. Explain the mismatch and require an owner-reviewed change to the contribution amount or sharing arrangement; never assign an extra kobo to one recipient. | This settles pot-sharing remainders only. Percentage-fee rounding is owner-selected per group under D05; mid-cycle entitlement changes remain under D09/D10/D13/D14. |
| D05 | Partly resolved: per group, the owner chooses fixed or percentage-of-member-scheduled-payout fees; separate collection or payout deduction; once per member per cycle or every contribution period; percentage-fee rounding from nearest kobo (halves up), always down or always up; fee-first or proportional deductions across payout instalments; separately collected fee due-date rules; and whether overdue fees block payouts. The owner decides recurring fees for each late joiner. Individual owner-approved fee exceptions are allowed, subject to owner-selected before-fee or after-fee equality. All organiser fees, including separately collected fees, count for after-fee equality. | Preview total fees across the cycle, distinguishing savings, organiser income, cash paid and effective after-fee benefit. Require explicit rounding, fee due-date and overdue-fee payout choices; show the rounded result and audit exceptions. Compare gross less all applicable fees for after-fee equality, without double counting payout deductions. An advance changes receipt timing, not chargeable periods. Allowing collection with overdue fees preserves the fee debt. | Small-instalment and final-kobo fee allocation remain open. No amount or rate is approved; flag deductions exceeding a payout rather than inventing negative payouts. |
| D06 | Resolved: full contributions are required; partial contributions are not allowed. | Settle only fully covered periods, keeping unused credit separate. An advance can cover whole periods and retain a remainder as credit. | Handling an unexpected underpayment remains open: preserve the actual receipt, but do not silently approve a partial contribution or invent a refund. |
| D07 | Resolved: extra contribution money stays as credit; at cycle end, the owner decides each case between next-cycle carry-forward in the same group and external refund. | Record the full receipt and expose unused credit. Audit the explicit settlement, prevent duplicate use, and do not count carry-forward as fresh money received. An approved refund remains pending until its actual payment is recorded. | Implement linked cross-cycle settlement with permission checks; no automatic transfer, refund or movement to a different group. A future-cycle decision alone must not hide credit before the destination cycle exists. |
| D08 | Resolved: the owner sets oldest-unpaid-first or operator-selected eligible dates per group. | Enforce and audit the group rule, skip paid dates, preview exact allocations and preserve one actual receipt. Apply whole-contribution and unused-credit rules. | Changes to already-confirmed allocations require explicit audited correction, not silent reallocation. Both allocation modes are now illustrated locally; live enforcement remains unbuilt. |
| D09 | Partly resolved: current-cycle joining is allowed; the owner chooses contribution start and whether the joiner must clear overdue contributions before collecting. | Preview and audit the owner’s choices and resulting obligations. Enforce the individual clearance rule alongside normal payout permissions; preserve debts and completed payouts. | Any pot, slot or schedule adjustments needed to preserve equal payouts still need approval; a generic shortfall permission must not bypass an owner-imposed clearance requirement. |
| D10 | Partly resolved: early departure requires owner approval. The owner decides remaining contributions for departing recipients and each settlement for members who have not collected. | Preview and audit the distinct departure, obligation and settlement decisions. Preserve originals; distinguish approved refunds from actual external refund payments. Do not infer existing-arrears waiver authority. | Funding impact of cancelled contributions/refunds, cycle-completion/equality effects, suspension and group-transfer rules remain open. Do not silently reduce other members' agreed payouts or mark an unpaid departing member as having collected. |
| D11 | Resolved: owner and specifically authorised admins may record payouts with outstanding contributions. | Require explicit shortfall-warning acknowledgement, check authority and group scope, and preserve arrears. Recorded receipts do not prove available bank funds. | Implement and verify server-side enforcement; no automatic money transfer. |
| D12 | Resolved: the owner chooses keep-locked-pending-approval or unlock-when-no-recorded-payout-remains per group. | Apply the explicit policy while preserving original payments, reversals and lock events. Do not automatically unlock under the zero-payout option while any unreversed payout payment remains. | Implementation must distinguish record correction from returned funds; changes to active lock policies still require safeguards. |
| D13 | When do expected shares become fixed if members or slots change? | Snapshot entitlements before confirmation and never change completed shares; review affected pending shares. | Live changes that alter recipient count/pot after collection starts. |
| D14 | Resolved policy choice: owner-reviewed mid-cycle amount changes are allowed; the owner decides for each change whether prepaid future dates retain old coverage or follow the new amount. | Preview the prospective effective period, before/after obligations, coverage, any top-up or credit, and payout/equality impacts. Preserve original receipts with linked adjustments; never silently change completed payouts. | Detailed decrease-to-credit and top-up behaviour under full-contribution rules still needs an approved example. No automatic refunds, silent receipt reallocation or retrospective edits. |
| D15 | Resolved date policy: the owner chooses at pause time whether future dates remain unchanged or shift forward. | Preview affected contribution and collection dates, audit the choice, and preserve past payments and existing debts. An open-ended pause needs a dated shift preview before resuming. | Whether new obligations accrue during a keep-dates pause, allowed financial actions while paused, and handling already-funded future periods remain open; do not silently cancel obligations or move allocations. |
| D16 | How are month ends, holidays, missed dates and custom-date duplicates handled? | Anchor-based monthly recurrence with explicit last-day policy; no assumed holiday skipping. | Edge-date schedule activation. |
| D17 | Resolved choices: the owner chooses full-only or instalment-enabled payouts per group, collection-number locking after the first payment or full payment, and fee-first or proportional fee deductions across instalments. | Record instalments as separate actual payment events against one entitlement, prevent overpayment and duplicate effects, and show Partly paid until fully settled. A permitted move must preserve the entitlement and prior payments. Cycle completion requires completed payouts. | Small-instalment and final-kobo fee allocation, changing lock settings after payments begin and settlement for a departing partly paid recipient remain open. Local no-fee scenarios illustrate only the previously designed controls; they do not implement fee allocation or live financial safeguards. |
| D18 | Is a revoked allocation a receipt cancellation or funds still held as credit? | Separate “correct covered dates” from “receipt recorded in error,” with precise reversal preview. | Live reversal amount and credit semantics. |
| D19 | Does bulk selection represent separate member receipts or one actual transfer? | Explicit receipt grouping; all-or-nothing batch validation. | Actual bulk transaction record generation. |
| D20 | Can historic corrections change an obligation's expected amount? Who approves? | Owner-only audited adjustment with before/after preview, never overwrite originals. | Historical correction permissions and adjustment events. |
| D21 | Which staff may export personal data and restore backups? | Separate export permission; owner-only restore with verification and maintenance plan. | Live exports/restores and retention policy. |
| D22 | Which login method is practical for the operator and staff? | Managed verified-identity sessions, invite-only app grants; confirm email access and recovery. | Final identity experience and owner onboarding. |

### Fairness warning

Equal member payouts are now required. At ₦50,000 a round, a two-person slot gets ₦25,000 each while a solo recipient gets ₦50,000; that arrangement must be rejected as-is. Show all expected member payouts before activation and explain any mismatch. Do not invent balancing payments or change the expected-pot rule to make an invalid arrangement fit.

### How to settle decisions

The user requested the remaining questions together, and approved the consolidated form. Do not restart that questionnaire or reinterpret illustrative screen data as policy. For a plan that fails the approved rules, the later app must explain the failed check rather than substitute a silent default.

## 3. Approved access matrix

The consolidated form approved this permission model, subject to the specific owner-only requirements in `07-approved-rules.md`. It is not a grant to any real account. Group-scoped permissions apply to all underlying rows, totals, lookup lists, report/export downloads and indirect links.

| Capability | Owner | Administrator | Restricted staff |
|---|---|---|---|
| View dashboard and selected group information | All | Assigned scope | Assigned scope if granted |
| Create/edit groups | Yes | Explicit grant; no owner-only policy choices | Explicit grant within assigned groups; no owner-only policy choices |
| Choose pause policy or approve resume | Yes, explicit review | No | No |
| Choose group financial policies or pause date policy | Yes, explicit review | No owner-policy authority inferred | No |
| Close/archive/safe-delete group | Yes, with constraints | Separate explicit grant | Off by default |
| Add/edit/suspend memberships | Yes | Explicit grant; late-join decisions remain owner-only | Explicit grant within assigned groups; late-join decisions remain owner-only |
| Reactivate memberships | Yes, explicit approval | No independent approval | No independent approval |
| Transfer/remove memberships | Yes, with departure and impact review | May assist if separately granted; cannot approve departure or move balances | Off by default |
| Decide late-join obligations/clearance, departure settlements or end-cycle credit | Yes, explicit review | No owner-decision authority inferred | No |
| Assign/move/swap uncollected numbers | Yes | Explicit grant | Separate explicit grant |
| Move collected membership | No ordinary path | No ordinary path | No |
| Approve individual/bulk/advance receipts | Yes | Explicit grant | Off by default; grant possible |
| Revoke contribution approval | Yes, reason | Separate explicit grant, reason | Off by default |
| Confirm member payout | Yes | Separate explicit grant | Off by default |
| Record payout with outstanding contributions | Yes, acknowledge shortfall | Separate explicit grant, acknowledge shortfall, scoped | No |
| Revoke payout confirmation | Yes, reason | Separate explicit grant, reason | Off by default |
| Review and start the next cycle | Yes, explicit review | No | No |
| Waive existing debt or correct historical expected amounts | Yes, reason-required adjustment | No | No |
| View reports | Yes | Explicit grant, scoped | Explicit grant, scoped |
| Export reports or member data | Yes | Separate explicit grant, scoped | Off by default |
| View activity | Yes | Scoped read grant | Scoped read grant |
| Edit/delete audit history | No normal UI/API | No | No |
| Invite/manage administrators | Yes | Only if explicitly delegated; cannot grant beyond own authority | No |
| Change business/security/backup settings | Yes | Separate grant for non-owner settings | No by default |
| Authorise backup restore | Yes, verified backup and maintenance plan | No | No |
| Suspend/remove owner or grant ownership | Protected owner-only process | No | No |

### Access safety

- Distinguish permission from group scope: an approval grant without access to that group is insufficient.
- Re-evaluate suspended accounts and changed permissions on the server before every write and export download.
- A user cannot elevate their own role or grant privileges they do not control.
- The last active owner cannot be removed or suspended through ordinary management.
- A denied screen says what access is missing and how to contact the owner, without revealing inaccessible group/member details.
- Prototype staff switches illustrate these states; they are not implemented security controls.

## 4. Review checklist before live implementation

- [ ] Operator has reviewed mobile daily tasks and understands money-in versus money-out confirmations.
- [x] Cycle/cadence, exact equal-share policy and entitlement snapshot timing are approved.
- [x] Full-contribution, remainder/credit, fee/rounding and overdue allocation policies are approved.
- [x] Join/exit/transfer, schedule change and payout reversal effects are approved.
- [x] Owner identity setup policy and staff default access are approved.
- [x] Data export, retention and backup/restore policies are approved.
- [ ] Actual owner is nominated and verified; operator email access is confirmed.
- [ ] Implementation passes the roadmap's persistence, permissions, financial integrity and restore checks.
- [ ] First build phase is separately authorised.
- [ ] Publishing and the GitHub push are separately authorised and verified.
