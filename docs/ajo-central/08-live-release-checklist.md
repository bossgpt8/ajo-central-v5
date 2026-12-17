# AJO CENTRAL: live release checklist

## What is implemented

- Blue-and-white responsive operator app with an invite-only owner and group-scoped staff.
- Verified-email/password application access, transactional PostgreSQL ledger, preview-and-confirm writes, retry protection, append-only financial events and owner/staff permission checks.
- Manual contribution, fee and payout recording only. The app does not access banks, send money, message members, or automatically send email invitations.
- Shared collection pots split in whole kobo, owner-selected fee and equality rules, advances/credit, corrections/refunds, cycle review, reports and scoped CSV export.
- The web app and API are separate artifacts in one Replit project and publish together.

## Gates before the first production publish

1. **Check sign-in methods in the Auth pane.** In the Project Editor's Auth pane, confirm **email and password is the only enabled provider** in both Development and Production. Replit manages these environments separately. The app rejects accounts that do not match an invited, verified email, but provider availability itself is controlled in the Auth pane.
2. **Verify owner access in the intended environment.** Store the nominated address as the Replit Secret `AJO_OWNER_EMAIL`, not in `.replit` or source control. The nominated owner must complete account creation and primary-email verification using that address before access is granted. First signup never grants owner. Staff are invited in the Administrators page after the owner signs in.
3. **Complete an isolated recovery drill.** Before real member records are entered, the operator should verify the supported recovery procedure in a non-production test environment and document who can perform it. Replit-managed production data uses Replit's database recovery controls; do not run a test restore against the live database or build an in-app dump job. Production recovery changes are owner-initiated from the Database pane.
4. **Review schema changes in Publish.** Publishing applies the development schema changes to production. Review any proposed table or column changes and do not choose an overwrite-data option unless replacing production data is explicitly intended.
5. **Create a real group only after owners agree to its schedule and financial policies.** Start with a test group that has no real participants. Confirm exact pot splits, fee treatment, due dates, payout permissions and exports with the operator before recording real transactions.

## After publishing

- Verify the published sign-in page and the owner account before inviting staff.
- Use the owner account to create the first group and review the exact contribution/collection schedule before starting its cycle.
- Record only payments that actually arrived and payouts actually handed over. A preview is a review, not a transfer.
- Configure and review Replit's production database recovery settings. Restores are irreversible changes to production records and must be done only for actual recovery.
- Keep exports private: they contain member details and financial history.

## Development verification

From the project root:

```sh
pnpm run typecheck
pnpm --filter @workspace/api-server test
pnpm run build
```

The database-backed test wraps its synthetic users, groups, payments and corrections in a transaction and rolls it all back. It does not create live test members.
