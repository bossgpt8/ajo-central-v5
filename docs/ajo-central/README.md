# AJO CENTRAL review package

Open `review.html` for the self-contained readable/printable version of the planning package.

Source documents:

1. `01-product-plan.md` — audience, confirmed rules, all 18 screens and operator journeys.
2. `02-architecture-and-data.md` — proposed stack, authentication, relational model and financial invariants.
3. `03-decisions-and-permissions.md` — confirmed policies, decision status and access matrix.
4. `04-roadmap-and-acceptance.md` — eight build phases, full specification traceability and acceptance tests.
5. `05-design-verification.md` — completed preview checks, corrections and explicit limitations.
6. `06-owner-controls-review.md` — where to review the owner controls and which approved rules still need implementation.
7. `07-approved-rules.md` — all remaining rules approved in the consolidated form; authoritative over older wording that lists these policies as open. Sign-in is verified email and password only.
8. `08-live-release-checklist.md` — current implementation summary and operator gates for authentication, recovery, schema review and the first production publish.

Regenerate the readable document after changing sources:

`node scripts/src/build-ajo-review.mjs`

Canvas designs live in the mockup sandbox's `ajo-central` folder. They are local-only illustrative prototypes, not the live application.
