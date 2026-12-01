# EverRest Development Journal

## 2026-12-01 — Phase 6: Deceased records and digital memorials

### Work completed

- Reused `deceased_records.plot_id`, `deceased_private_details`, `memorial_photos`, and `memory_journey`; no duplicate cemetery hierarchy or burial-assignment table was added.
- Added an administrator deceased-record list with name, cemetery, section, row, and plot search/filtering; created and edited records, assigned existing plots, published/unpublished/archived memorials, and added per-field public visibility controls.
- Added an administrator record workspace for approved profile/gallery photos, captions, alt text, dates, Memory Journey event authoring/reordering/publication, authorized family-account grants, and contribution moderation.
- Rebuilt the public memorial page with a portrait-led layout, approved photo gallery/lightbox, optional biography and personal description, chronological Memory Journey, share link, cemetery map and external directions links, approved messages, and the existing Premium media access behavior.
- Added public directory search for name, cemetery, section, row, and public plot number with portrait cards, filters, pagination, memorial links, and plot navigation.
- Added a family contribution workflow for authorized accounts. Photos, biography suggestions, Memory Journey events, and memorial messages remain private and pending until an administrator approves them.
- Kept photos in the existing private bucket; public image links are short-lived signed URLs. Exact dates and personal/private details are only returned by the public-safe view when the corresponding visibility setting is enabled.

### Database and verification

- Added `supabase/migrations/20261201000300_phase6_memorial_experience.sql` to extend existing tables and add family permissions/contribution workflow with RLS, admin-checked review/grant functions, publication filters, and profile/event-photo metadata.
- Added `supabase/tests/verify_phase6.sql` for migration, view, storage, and RLS checks. It is intended to run in the hosted Supabase SQL Editor after the migration.
- `npm run build` passed after Phase 6 UI implementation. Live Supabase tests and administrator/family/browser workflow checks still require applying the migration and running the manual checklist in `supabase/README.md`.
- No Git push, deployment, or Notion update was performed. QR generation remains Phase 7.

## 2026-12-01 — Phase 5: Interactive cemetery maps

### Work completed

- Added Leaflet maps for published cemetery locations and saved internal cemetery layouts. The geographic page uses only saved latitude/longitude; geolocation runs only after a visitor clicks the location button and remains in browser state.
- Added external Google Maps walking/driving directions using a saved entrance location when available, or the cemetery coordinates as fallback. No API key, distance, or time estimate is used.
- Added internal plot search, memorial search, status colors, selection highlighting, location-opt-in grave links, and route highlighting.
- Added an administrator editor for real coordinates, private site-plan uploads, section/row labels, existing plot positions, entrances, landmarks, junctions, and connected walkway segments. Plot positions are stored on the existing `plots.map_x`/`map_y` records.
- Smart Grave Navigator uses Dijkstra across only configured walkway connections. An unconnected target receives section/row/plot guidance rather than a drawn route.
- Used Leaflet's `CRS.Simple` for normalized internal site plans, with a grid fallback when no background plan is uploaded.

### Database and files

- Added `supabase/migrations/20261130000300_interactive_cemetery_maps.sql` and `supabase/tests/verify_phase5.sql`.
- Added `cemetery_map_layouts` and `cemetery_map_features`, private `cemetery-layouts` storage, admin-only RLS, published-only public views, and location-gated `public_memorials.plot_id`.
- Added Leaflet dependency; shared map canvas, public geographic/internal map pages, admin editor, Supabase service helpers, and routing helper.
- Updated app routes and navigation, public search links, `.env.example`, README, Supabase setup, and deployment notes.

### Checks and outstanding manual setup

- Run `npm run check:maps` for the local route algorithm checks and `npm run build` for the production bundle.
- The SQL migration and rollback verifier must still be run by the project owner in the Supabase SQL Editor. No hosted schema was modified from this development environment.
- Before a cemetery appears on the world map, an administrator must add real coordinates and publish it. Before grave navigation works, the admin must upload/configure a plan, place the existing plots, and connect the true walkway network.
- The OpenStreetMap standard tile service has no service-level guarantee. The app keeps attribution and supports `VITE_MAP_TILE_URL`; choose a suitable provider for the expected traffic before public launch.
- No deployment, Git push, Notion update, or Phase 6 work was performed.

## 2026-11-30 — Phase 4: Cemetery management

### Work completed

- Inspected the existing Phase 2 cemetery schema, RLS policies, public views, auth/role checks, subscription functionality, and UI before extending the project.
- Reused `cemeteries`, `sections`, `rows`, `plots`, and the existing `deceased_records.plot_id` foreign key. No second burial-assignment relationship was introduced.
- Added administrator overview statistics, cemetery listing and detail pages, and administration pages for sections, rows, and plots.
- Added create/edit/search/filter/archive workflows, responsive tables/cards, pagination, loading/empty/success/error states, and confirmation prompts.
- Added plot batch creation, occupancy display, existing-record assignment, and database validation for capacity and status consistency.
- Added a safe published-cemetery detail route backed by `public.public_cemeteries`.
- Added a Vercel SPA rewrite and created deployment documentation. No deployment, Git push, or Notion update was performed.

### Database changes

- Added `supabase/migrations/20261130000200_cemetery_management.sql`.
- The migration adds cemetery contact/cover/opening-hour fields, row codes/descriptions/archive state, plot codes/archive state, uniqueness/search indexes, occupancy/status triggers, archive-aware public RLS/view filters, and administrator-only statistics/occupancy views.
- Public contact details are returned only when `contact_is_public` is true, and only for published cemeteries. Anonymous users query the allowlisted view; they have no direct grant on the underlying contact columns.
- `unavailable` is retained as the existing database enum value and presented as **Under maintenance** in the administrator interface.
- Existing FK `deceased_records.plot_id` remains the occupancy source of truth. `admin_plot_occupancy` computes counts from records.
- Added `supabase/tests/verify_phase4.sql`; it checks RLS/grants/indexes and tests capacity/status updates using temporary fictional rows in a transaction that rolls back.

### Files created/updated

- Created admin layout/primitives, cemetery editor, dashboard/list/detail pages, section/row/plot pages, service functions, public cemetery detail page, Phase 4 migration and SQL verification, root README, this journal, deployment instructions, and `vercel.json`.
- Updated app routing, administrator navigation, public cemetery search links, and the cemetery service.

### Checks

- Final `npm run build` passed after the Phase 4 UI, security, and documentation review (Vite 6.4.6; 1,673 modules transformed).
- `git diff --check` passed (Git reports only its normal LF-to-CRLF working-copy notices), and `npm ls --depth=0` completed without missing or invalid dependencies.
- Supabase Phase 4 migration and `verify_phase4.sql` still need to be applied/run in the hosted project; this environment did not execute them against the user's Supabase database.
- Live administrator CRUD and public-role tests remain pending until the migration is applied and the browser workflow is exercised.

## 2026-12-01 — Phase 7: secure QR memorials

### Work implemented

- Reused the Phase 2 `qr_codes` table; no duplicate QR table was created.
- Added an administrator QR registry at `/admin/qr-codes`, linked from the admin navigation. It lists QR status and the associated published person's cemetery/section/row/plot location without exposing token hashes.
- Added server-side QR generation using 256-bit random tokens. The Edge Function hashes tokens with SHA-256, and the database stores only the hash. The raw token is returned only in the create response so the administrator can download or print the new code; it is not persisted or retrievable later.
- Added atomic token rotation and revocation functions. Replacing a QR immediately deactivates the previously printed token. The database migration removes direct browser grants on `qr_codes`, and only the service-role Edge Function can manage the token registry.
- Added a public resolver route at `/q/:token`. The Edge Function validates active tokens and returns only the corresponding published memorial slug; the existing public memorial page then loads its pre-existing public-safe fields. Invalid, revoked, unpublished, or unavailable records receive a generic unavailable result.
- Added `/scan` with camera scanning, image upload, and manual URL entry. It uses the browser `BarcodeDetector` where supported and dynamically loads ZXing from an ESM CDN as a fallback for browsers without native QR detection. The normal phone camera can also open the HTTPS QR URL directly.
- Added SVG/PNG download and a printable memorial QR card from the admin preview.

### Database and configuration

- Added `supabase/migrations/20261201000600_phase7_secure_qr_codes.sql` to revoke direct browser access, add service-role-only atomic rotate/revoke functions, and ensure only published public memorials can receive QR codes.
- Added `supabase/tests/verify_phase7.sql` to check table permissions, RPC permissions, and the unique-active-token index.
- Added `supabase/functions/qr-codes/index.ts`. The function is configured with gateway JWT verification disabled because it serves public token resolution; management actions still verify the user's access token and check membership in `platform_admins` inside the function.
- Added `VITE_SITE_URL` as an optional frontend setting and documented the matching `SITE_URL` Supabase Edge Function secret. Use the final Vercel origin for both before generating QR cards for physical placement.
- Added `scripts/check-phase7.mjs` and the `npm run check:qr` command for source-level regression checks.

### Verification status and remaining setup

- Passed the Phase 7 static source checks with `node scripts/check-phase7.mjs`.
- Passed JavaScript/JSX syntax transpilation checks across 54 frontend files and the new QR Edge Function source.
- A full Vite production build could not be executed in this environment because project dependencies were not installed and npm registry access failed with a DNS `EAI_AGAIN` error. No dependencies were added to `package.json` for Phase 7; QR SVG generation runs in the Deno Edge Function, and scanner fallback loads ZXing at runtime from an ESM CDN.
- The Phase 7 SQL migration and SQL verifier have not been applied to the hosted Supabase project from this environment. The `qr-codes` Edge Function has not been deployed, and no real camera/phone scan has been run. These require the project owner's Supabase/Vercel environment.
- Before live QR generation, apply the Phase 7 migration, run the SQL verifier, deploy the Edge Function, configure the final `SITE_URL` secret and matching `VITE_SITE_URL`, then redeploy the frontend. Test one published fictional memorial on an actual phone and revoke/replace it to verify the old printed code stops resolving.
- No Git push, Vercel deployment, or Notion update was performed.


## 2026-12-01 — Phase 8: premium multimedia management

### Work completed

- Inspected and reused the existing Phase 3 `memorial_media` table, private `memorial-premium` bucket, admin-only Storage policies, public-safe `public_memorial_media` view, subscription tables, and `premium-media-access` Edge Function. No duplicate media table, bucket, or subscription system was introduced.
- Added an administrator media workflow to each deceased record's existing **Manage memorial** page. Authorized administrators can upload MP4/WebM videos and MP3/M4A/OGG/WAV/WebM voice notes, preview private media, edit titles/descriptions, replace files, publish/unpublish, and delete media.
- Added upload validation for media kind, MIME type, extension, non-empty files, and the existing 100 MiB bucket limit. Media metadata records MIME type and file size. If metadata insert fails after upload, the service attempts to remove the orphaned object. Replacing a file uploads the new object first and updates the row before attempting old-object cleanup.
- Enhanced public memorial cards so Free visitors see the approved video/audio labels in a locked card and a sign-in or Premium-plan link; only a signed-in account with current Premium access sees the Play control. Playback still requests a temporary signed URL from the server function.
- Hardened `premium-media-access` to reject archived records/plots, inactive rows/sections, unpublished cemeteries, invalid media kinds, and storage paths that are not scoped under the associated deceased-record UUID. It still checks the signed-in user, Premium plan, active status, start time, and expiry before generating a 5-minute signed URL.
- Added an additive migration for `content_type` and `file_size_bytes`, a Phase 8 SQL verifier, and a static source regression check (`npm run check:media`).

### Files created/updated

- Created `src/services/adminMediaService.js` for private upload, list/preview, metadata updates, file replacement, and deletion.
- Created `supabase/migrations/20261201000700_phase8_memorial_media_management.sql`, `supabase/tests/verify_phase8.sql`, and `scripts/check-phase8.mjs`.
- Updated `src/pages/admin/AdminMemorialManagePage.jsx` with Premium video/voice-note management and `src/pages/public/MemorialPage.jsx` with Free/Premium locked-card and playback behavior.
- Hardened `supabase/functions/premium-media-access/index.ts`.
- Updated `package.json`, README, Supabase setup instructions, deployment guide, and this journal.

### Security and access behavior

- Premium objects remain in the existing private `memorial-premium` bucket. The admin UI uploads to `<deceased-record-uuid>/<random-file-name>`, matching the existing administrator-only Storage path policy.
- Public media labels come from `public_memorial_media`, which intentionally omits storage paths and upload metadata.
- The Edge Function requires a valid bearer token and a currently active, unexpired Premium plan. It checks media approval and public memorial/cemetery availability before issuing a five-minute signed URL.
- QR visitors use the same memorial page and therefore retain the same media restrictions.
- No payment gateway was added; current subscription activation remains the existing manual/test process.

### Verification and remaining manual setup

- Added `npm run check:media` for static source checks. A full Vite build and browser playback test still need to be run in the local environment after dependencies are available.
- Apply `20261201000700_phase8_memorial_media_management.sql`, run `tests/verify_phase8.sql`, and deploy `premium-media-access` with `npx supabase functions deploy premium-media-access`.
- Verify upload/replace/delete using fictional test files as an authorized cemetery administrator; test locked media with a signed-out visitor and Free account; test playback with an active Premium test account; and test denial after expiry.
- No Git push, Vercel deployment, payment-provider integration, or Notion update was performed.

## Phase 9 — Full integration, security review and production preparation

**Status:** Source-level integration checks completed; hosted environment and device checks remain pending.

### Work completed

- Reviewed the integrated Phase 1–8 routes, services, SQL migrations, RLS-related source, QR Edge Function, Premium media Edge Function, and Vercel SPA configuration.
- Added optional camera flashlight control to the QR scanner for browser/device combinations that expose the torch capability.
- Added UUID validation for Premium media IDs before querying Supabase.
- Captured the Phase 7 service-role view and hierarchy permissions in an additive Phase 9 migration so the manual QR permissions fix is reproducible in future environments.
- Added a Phase 9 SQL verification script for QR registry privacy, Edge Function column access, Premium Storage privacy and public-safe media view fields.
- Added static Phase 9 integration checks and a `check:all` command.
- Added system architecture, database documentation and a final test report.

### Verification performed

- `npm run check:maps` — passed.
- `npm run check:qr` — passed.
- `npm run check:media` — passed.
- `npm run check:phase9` — passed (19 checks).
- `npm run check:all` — passed.
- Babel parser check — 63 JavaScript, JSX and Edge Function TypeScript files parsed successfully.

### Outstanding work

- Apply the Phase 9 privilege migration and run its SQL verifier in the owner's Supabase project.
- Redeploy the updated `premium-media-access` Edge Function.
- Run the Supabase connection check with the owner's local `.env.local`.
- Run the production Vite build on the Windows development machine after `npm install`.
- Test camera scanning, token revocation, Free/Premium media access and actual uploads with fictional records on real devices.
- Complete GitHub push, Notion journal import/page update and Vercel deployment only after the owner approves and supplies any required account access.

See `docs/FINAL_TEST_REPORT.md` for the exact results and remaining test procedure.
