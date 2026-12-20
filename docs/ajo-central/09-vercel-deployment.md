# Vercel deployment preparation

This repository is configured for one Vercel project that serves the Vite application and the Express API. The API is exposed through a Vercel function at `/api/*`; the browser continues to call same-origin `/api` routes.

## Import and build settings

Import the repository into Vercel with the repository root as the project root. `vercel.json` supplies the workspace install command, build command, static output directory, and page-route rewrites.

The build runs the shared libraries first, bundles the API for its serverless entry point, then builds the Vite frontend with `BASE_PATH=/`. The root package requires Node.js 24.12 or newer for the Firebase SDK.

## Required Vercel environment variables

Add these through Vercel's Environment Variables settings. Never commit values to this repository or paste credentials into chat.

| Variable | Use |
| --- | --- |
| `DATABASE_URL` | Reachable PostgreSQL production connection string |
| `AJO_OWNER_EMAIL` | The verified email nominated for the first owner |
| `FIREBASE_PROJECT_ID` | Firebase project used by server-side ID-token verification |
| `FIREBASE_CLIENT_EMAIL` | Firebase Admin service-account email |
| `FIREBASE_PRIVATE_KEY` | Firebase Admin private key; preserve newlines or use `\n` escapes |
| `VITE_FIREBASE_API_KEY` | Firebase web app configuration; public in the built browser bundle |
| `VITE_FIREBASE_AUTH_DOMAIN` | Firebase web app configuration |
| `VITE_FIREBASE_PROJECT_ID` | Firebase web app configuration |
| `VITE_FIREBASE_APP_ID` | Firebase web app configuration |

Enable only Firebase **Email/Password** sign-in. Add the production and preview Vercel hostnames to Firebase Authentication's authorised domains. Configure Firebase's verification and password-reset email templates before testing them. Firebase Authentication is the only Firebase feature used; member and financial records remain in PostgreSQL.

Use separate Firebase projects and non-production databases for Vercel Preview and Development deployments. Do not point Preview deployments at production financial records. If safe non-production values are not available, disable those deployments until they are. The `VITE_FIREBASE_*` settings are public client configuration; never put the Admin private key in a `VITE_` variable.

## Database requirement

The Replit development database URL is scoped to Replit and cannot be used from Vercel. To keep the existing Replit database without migrating data, use the **Production Database** connection string from the Replit Database tool's **Settings** tab as Vercel's production `DATABASE_URL`. Replit's production database must already exist and permit that external connection.

This setup does not copy or migrate database records. The Firebase account-link columns must exist in the database before this version receives traffic. Apply the schema change to the intended development database first, then separately review and apply it to production using the approved database process. Review the production schema and recovery plan before sending live traffic. Vercel functions use a one-connection PostgreSQL pool per warm instance to reduce connection pressure.

## Owner setup and account linking

The nominated owner must sign up using the exact `AJO_OWNER_EMAIL` address and verify it. Only that nominated owner row can claim its first Firebase identity without a prior owner approval. Every other invited account must verify its email and wait for the owner to approve the identity link on the Administrators page. Unknown emails do not receive app access. A Firebase account by itself never creates an AJO owner or grants access to financial records.

Existing Clerk identities and passwords are not migrated into Firebase. Each existing user must create a Firebase sign-in using the same email already invited in PostgreSQL, verify it and wait for the owner to approve the link. Existing AJO roles and financial records remain in PostgreSQL.

## Verification before live use

1. Confirm the production database can be reached from the Vercel function environment using the production connection string.
2. Confirm Firebase Email/Password is enabled and all Vercel hostnames are authorised.
3. Run email verification, password reset, owner bootstrap, pending account-link approval and rejection on a non-production deployment with non-production data.
4. Confirm staff cannot see records or approve links before owner approval; verify owner-only approval on the API, not just in the UI.
5. Check the deployed API health route at `/api/healthz`.
6. Only enable the Production environment after the database schema, nominated owner, recovery path, and Firebase checks pass.

Preparing this repository does not deploy it, create a Vercel project, configure Vercel environment variables, or publish it.
