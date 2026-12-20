# AJO CENTRAL: live release checklist

## What is implemented

- Blue-and-white responsive operator app with an invite-only owner and group-scoped staff.
- Firebase verified-email/password sign-in, owner-approved account linking, transactional PostgreSQL ledger, preview-and-confirm writes, retry protection, append-only financial events and owner/staff permission checks.
- Manual contribution, fee and payout recording only. The app does not access banks, send money, message members, or automatically send email invitations.
- Shared collection pots split in whole kobo, owner-selected fee and equality rules, advances/credit, corrections/refunds, cycle review, reports and scoped CSV export.
- The web app and API can run together on Vercel. Vercel configuration and environment setup are documented in `09-vercel-deployment.md`.

## Gates before the first production publish

1. **Configure Firebase Authentication.** Enable Email/Password only, configure verification and reset emails, and authorize the Vercel preview and production domains. The app uses Firebase for sign-in only; it does not use Firestore.
2. **Set Vercel environment variables.** Configure the Firebase web settings, private Admin credentials, production PostgreSQL URL, and nominated `AJO_OWNER_EMAIL` from `09-vercel-deployment.md`. Keep Preview on separate Firebase and database projects.
3. **Verify owner access.** The nominated owner must create a Firebase account using the exact `AJO_OWNER_EMAIL` and verify it. No other first signup can become owner. The owner approves each invited user's Firebase account link from Administrators.
4. **Apply and review the database schema.** Add the pending identity-link columns to the intended PostgreSQL database before deploying this version. Do not apply a development-only push to production without reviewing its impact.
5. **Complete an isolated recovery drill.** Before real member records are entered, verify the supported recovery procedure in a non-production test environment and document who can perform it. Never run a test restore against live records.
6. **Test the entire sign-in and access flow** on a non-production deployment with non-production data, including verification, password reset, owner bootstrap, approval and rejection.
7. **Create a real group only after owners agree to its schedule and financial policies.** Start with a test group that has no real participants. Confirm exact pot splits, fee treatment, due dates, payout permissions and exports before recording real transactions.

## After publishing

- Verify the Vercel sign-in page, email verification, nominated owner and approval flow before inviting staff.
- Use the owner account to create the first group and review the exact contribution/collection schedule before starting its cycle.
- Record only payments that actually arrived and payouts actually handed over. A preview is a review, not a transfer.
- Configure and review production PostgreSQL recovery. Restores are irreversible changes to production records and must be done only for actual recovery.
- Keep exports private: they contain member details and financial history.

## Development verification

From the project root:

```sh
pnpm run typecheck
pnpm --filter @workspace/api-server test
pnpm run build
```

The database-backed test wraps its synthetic users, groups, payments and corrections in a transaction and rolls it all back. It does not create live test members.
