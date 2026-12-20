---
name: Firebase sign-in and Vercel hosting
description: The user's auth-provider choice and database constraints for external hosting.
---

The user chose Firebase Authentication for sign-in only. Keep AJO CENTRAL's financial records and account roles in PostgreSQL; do not move them to Firestore or Realtime Database. The user also requires owner approval for each existing user's Firebase account link. Preserve the previously approved designated-owner bootstrap rule; never let an arbitrary first signup become owner.

The user plans to discuss a companion app later that loads the V5 website build produced by GitHub Actions. Do not start that separate app without a new request.

For an external host such as Vercel, do not use the Replit development database URL: it is scoped to the Replit app. Replit documents external PostgreSQL clients connecting with the production database connection string from Database → Production Database → Settings.

The Replit-managed production database may not appear until the app is published on Replit; seeing only Development before that is expected. For a Vercel-only launch, either provision Replit Production by publishing there or use a separate hosted PostgreSQL provider and configure its URL in Vercel. Do not point Vercel at the development database.

**Why:** The user explicitly chose Firebase Auth while preserving PostgreSQL, and requires an owner-controlled transition so account linking cannot silently grant access.

**How to apply:** Use Firebase Auth for verified email/password sign-in, keep PostgreSQL as the source of financial truth, place existing-user links in a pending state until an owner approves them, use non-production identities and data for previews, and put private Firebase service credentials in Vercel environment settings rather than source control.
