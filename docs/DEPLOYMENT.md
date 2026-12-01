# Deployment preparation

This guide prepares the project for GitHub, Vercel, and the existing hosted Supabase project. It does not deploy or publish the application.

## Before deployment

- Confirm `.env.local` is ignored by Git. Never commit Supabase secret/service-role keys.
- Keep only `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` in Vercel frontend environment settings. Anything prefixed with `VITE_` is public in browser bundles.
- Apply and verify database migrations in Supabase before publishing frontend features that depend on them.
- The current Supabase project was originally configured through the SQL Editor. Before using `supabase db push`, reconcile the hosted migration history first; do not let the CLI reapply Phase 2/3 schemas to an already initialized database.
- Configure a custom SMTP provider before relying on hosted sign-up emails for general users. The built-in Supabase email service is limited for development use.
- Pick an appropriate tile provider for expected public traffic before launch. The local default is OpenStreetMap's standard raster tile service with required attribution; it is best-effort and subject to its [usage policy](https://operations.osmfoundation.org/policies/tiles/). Set `VITE_MAP_TILE_URL` to another compatible template if needed. Never prefetch tiles.
- Apply and run the Phase 5 map migration/verifier before shipping map pages. Configure real geographic cemetery and entrance coordinates, upload site plans, and position/route data from `/admin/maps`; no map data is inferred from sample records.
- Apply and run the Phase 6 memorial migration/verifier before publishing the deceased-record and family-contribution screens.
- Apply and run the Phase 7 secure QR migration/verifier before enabling QR management. Deploy the `qr-codes` Edge Function with gateway JWT verification disabled because public token resolution is anonymous; management actions validate JWT and platform-admin membership inside the function. The migration reuses the existing QR table and does not create a duplicate table.
- For Phase 8, apply `20261201000700_phase8_memorial_media_management.sql`, run `tests/verify_phase8.sql`, and deploy `premium-media-access` with gateway JWT verification enabled. Keep the `memorial-premium` bucket private; its existing policies allow media object management only to authorized cemetery administrators. Premium playback must go through the function and its five-minute signed URLs.

## Vercel setup (when authorized)

1. Push the reviewed project to the GitHub repository only after explicit approval.
2. Import that repository into Vercel and keep the project root at the repository root.
3. Use the Vite defaults: build command `npm run build`, output directory `dist`, install command `npm install`.
4. Add `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` to Vercel for Preview and Production, using the Supabase project URL and public publishable key. Do not add a secret key to Vercel frontend variables.
5. Set `VITE_SITE_URL` to the exact production origin (for example, `https://your-project.vercel.app`) in Vercel Preview/Production settings. Set the matching `SITE_URL` as a Supabase Edge Function secret so generated, printed QR links always use the canonical website.
6. Deploy only after checking the production build and Supabase RLS policies. `vercel.json` provides the React Router SPA fallback.

## Supabase changes

- Database SQL is versioned under `supabase/migrations`.
- The Phase 4 schema is additive and does not create duplicate cemetery tables.
- Phase 5 adds `cemetery_map_layouts` and `cemetery_map_features`, private site-plan storage, published-only map views, and saved walkway connections. The route planner will not invent a path or distance when those connections are missing.
- Phase 6 adds privacy visibility controls, profile-photo and event-photo metadata, archive state, administrator-managed family permissions, and moderated contributions. Family contributions stay private until approved; memorial photo storage remains private and public pages request short-lived signed URLs.
- Phase 8 reuses the Phase 3 `memorial_media` table and private `memorial-premium` bucket, adding MIME type and file-size metadata for video and voice-note uploads. The public media view still exposes only approved labels; the Premium Edge Function validates the user subscription and memorial publication before issuing a short-lived signed URL.
- Edge Functions belong under `supabase/functions`. Keep gateway JWT verification enabled by default; `qr-codes` is a deliberate exception for its anonymous resolver and performs its own JWT/platform-admin checks on management actions. Keep server-only credentials inside Supabase's function runtime.
- The hosted project has been updated through the Dashboard SQL Editor; reconcile migration history before switching to automated CLI migration pushes. Phase 7 uses the existing `qr_codes` table, revokes direct browser access to that table, and adds service-role-only atomic rotate/revoke functions. Deploy the function with `npx supabase functions deploy qr-codes --no-verify-jwt`. Then set the canonical URL with `npx supabase secrets set SITE_URL=https://your-production-domain`. Run `supabase/tests/verify_phase7.sql` in the SQL Editor.

## Local preview

```sh
npm install
npm run build
npm run preview
```

Review `http://localhost:4173` (or the URL printed by Vite) before any future publication.

## Phase 8: premium media deployment

1. Apply `supabase/migrations/20261201000700_phase8_memorial_media_management.sql` after Phase 7 and run `supabase/tests/verify_phase8.sql`. The migration is additive and reuses the existing `memorial_media` table and `memorial-premium` bucket.
2. Deploy the server function: `npx supabase functions deploy premium-media-access`. Keep gateway JWT verification enabled (`verify_jwt = true` in `supabase/config.toml`). The function verifies the bearer token, active Premium plan, subscription start/expiry, approved media, published memorial and cemetery hierarchy before returning a five-minute signed URL.
3. Sign in as a cemetery administrator and open **Admin → Deceased records → Manage memorial**. Upload a fictional MP4/WebM video and an MP3/M4A/OGG/WAV/WebM voice note. Preview, edit, replace, unpublish, publish, and delete operations use the private bucket.
4. Sign out and open the published memorial. Free visitors should see approved media titles and locked cards, but no player URL. Sign in with an account with an active Premium subscription, click Play, and verify that the Edge Function returns a temporary signed URL. Repeat with an expired/Free account and confirm that the function rejects access.
5. The database migration does not configure or charge payments. Existing manual/test subscription activation remains a demonstration workflow; use a real payment provider only after separate integration and review.

## Phase 9: final integration preparation

1. Review `docs/FINAL_TEST_REPORT.md` and complete its manual checks before describing the release as production-tested.
2. Back up the hosted Supabase project. Run `supabase/migrations/20261202000100_phase9_edge_function_privileges.sql` once in the SQL Editor, then run `supabase/tests/verify_phase9.sql`. This makes the service-role read permissions used by QR and Premium Edge Functions repeatable.
3. Redeploy the updated Premium media function: `npx supabase functions deploy premium-media-access`. Keep gateway JWT verification enabled for this function.
4. On the Windows development PC, run `npm install`, `npm run check:all`, and `npm run build`. Do not deploy if the build fails.
5. Test the QR scanner and revoked-token behavior with a real phone camera over HTTPS. Test Free and active Premium accounts separately and confirm the Free account never receives a signed media URL.
6. Only after local checks pass should the owner authorize GitHub push and Vercel deployment. Then verify direct refreshes for `/scan`, `/q/<token>`, memorial URLs and admin routes.
7. Update or import `docs/DEVELOPMENT_JOURNAL.md` into the owner's Notion workspace. Do not state a Notion page exists until it has actually been created.

`npm run check:all` runs local static checks for saved map routing, QR workflow, Premium media source wiring and Phase 9 integration invariants. `npm run check:supabase` additionally requires the owner's local `.env.local`.
