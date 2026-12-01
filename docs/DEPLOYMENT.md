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
- Edge Functions belong under `supabase/functions`. Keep gateway JWT verification enabled by default; `qr-codes` is a deliberate exception for its anonymous resolver and performs its own JWT/platform-admin checks on management actions. Keep server-only credentials inside Supabase's function runtime.
- The hosted project has been updated through the Dashboard SQL Editor; reconcile migration history before switching to automated CLI migration pushes. Phase 7 uses the existing `qr_codes` table, revokes direct browser access to that table, and adds service-role-only atomic rotate/revoke functions. Deploy the function with `npx supabase functions deploy qr-codes --no-verify-jwt`. Then set the canonical URL with `npx supabase secrets set SITE_URL=https://your-production-domain`. Run `supabase/tests/verify_phase7.sql` in the SQL Editor.

## Local preview

```sh
npm install
npm run build
npm run preview
```

Review `http://localhost:4173` (or the URL printed by Vite) before any future publication.
