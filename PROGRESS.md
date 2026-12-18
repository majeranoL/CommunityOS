# CommunityOS reusability progress

Baseline: `d3e0dee` on `main` (single-HOA and optional-module changes merged). One installation serves one HOA and one database.

## Phase 1 — Site identity
- Added a nullable, forward-only migration for the website name and description. Existing installations retain their accounts, HOA name, and color/logo settings.
- Presidents and authorized officers can edit identity under Settings → Branding. Public pages, browser metadata, authentication, navigation, emails, and receipts consume HOA branding. Protected media is not made public; use a public HTTPS image URL or static site path for a public logo/favicon.
- Frontend and backend production builds passed. New identity tests cover fallback, updates and safe asset selection.

## Phase 2 — First-time setup

- Extended the existing `/get-started` and signup API instead of adding a parallel provisioning path. Ready and unconfigured installations open the wizard from the root URL.
- The six stages are readiness/key verification, HOA details, appearance, optional services, President account, and review. No writes happen before confirmation. Website name/description, public logo/favicon and colors are optional; server credentials stay in the server environment.
- Optional modules use the deployed feature catalog and its defaults. The existing lock prevents concurrent installation; invalid choices roll back the HOA and President together. An existing or archived HOA permanently locks both setup actions.
- Existing user and HOA data is not migrated to a new tenant. The only schema change is two nullable website identity columns. For upgrades, back up the database and uploads and run `npx prisma migrate deploy`.

### Verification on the feature branch

Both production builds passed. All 220 backend unit tests, 58 frontend unit tests and 30 PostgreSQL 16 API integration tests passed. The real Chromium first-run test entered from `/` at 390 px, rejected an incorrect key, reviewed a module selection, returned to edit, launched the HOA, confirmed the President’s dashboard, renamed the site in desktop Settings, and checked landing/login/registration in a separate anonymous session. Two simultaneous API submissions created only one HOA. Both ESLint checks completed without errors (warnings remain).

To rerun the browser check, use a **new empty disposable local PostgreSQL database** named `community_os_wizard_test`; do not seed it. Set `DATABASE_URL` and a test-only `HOA_SETUP_KEY` for the servers and test runner. Apply all migrations, start the API on 3000 and Vite on 5173, and include `http://127.0.0.1:5173` in `CORS_ORIGINS`. In the frontend run `npx playwright install chromium`, then `npx playwright test -c playwright.first-run.config.ts`. The test refuses other database names or non-loopback addresses. It creates one synthetic HOA and does not reset or delete data. Email templates were tested without SMTP; there was no live mail delivery, deployment, or production-data trial.

**Next phase:** extend optional-module management beyond the existing catalog, audit menu/API/background behavior for each new toggle, and keep per-phase tests and progress notes. The editable landing-page builder, simplified deployment, backup/upgrade tooling and full open-source documentation remain later roadmap items.
