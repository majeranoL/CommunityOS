# CommunityOS reusability progress

Baseline: `d3e0dee` on `main` (single-HOA and optional-module changes merged). One installation serves one HOA and one database.

## Phase 1 — Site identity
- Added a nullable, forward-only migration for the website name and description. Existing installations retain their accounts, HOA name, and color/logo settings.
- Presidents and authorized officers can edit identity under Settings → Branding. Public pages, browser metadata, authentication, navigation, emails, and receipts consume HOA branding. Protected media is not made public; use a public HTTPS image URL or static site path for a public logo/favicon.
- Frontend and backend production builds passed. New identity tests cover fallback, updates and safe asset selection.

**Next:** expand the existing installation-key flow at `/get-started` with readiness, branding, atomic module selection, review, and a permanent lockout after an HOA exists.
