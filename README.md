# EverRest

EverRest is a cemetery management and digital memorial application built with React, Vite, Tailwind CSS, and Supabase.

## Run locally

1. Install Node.js LTS and Git.
2. In the project folder, install dependencies:

   ```sh
   npm install
   ```

3. Copy `.env.example` to `.env.local` and enter your Supabase project URL and **publishable** key. Never put a Supabase secret/service-role key in a `VITE_` variable or browser code.
4. Start the app:

   ```sh
   npm run dev
   ```

5. Open the local URL printed by Vite (usually `http://localhost:5173/`). Keep the terminal open while using the site.

## Current features

- Public directory search for published memorials and cemeteries.
- Supabase email/password accounts, profile updates, and subscription requests.
- Platform administrator subscription review and cemetery hierarchy management.
- Cemetery, section, row, plot, capacity, assignment, and publication workflows.
- Public cemetery detail pages read only from allowlisted published views.
- An interactive geographic map of published cemeteries with saved coordinates, optional click-to-request location, and external directions.
- A saved internal cemetery plan with plot search, status legend, and routes calculated only from administrator-configured walkway connections.
- An administrator map editor for geographic coordinates, private site-plan uploads, sections/rows/plot positions, entrances, landmarks, and walkway junctions.
- Administrator deceased-record management connected to existing burial plots, including publication and per-field privacy controls.
- Public memorial pages with approved photo galleries, a Memory Journey timeline, share links, and optional grave navigation.
- Secure QR memorial generation for published records, an administrator QR registry, print/download options, public QR resolution, and a browser scanning page.
- Administrator-managed memorial videos and voice notes in private storage, with Premium-only signed playback and Free visitor lock cards.
- Administrator-managed family access with private photo, biography, event, and message suggestions that require approval before publication.

The Phase 7 QR system uses random 256-bit tokens; only SHA-256 hashes are stored. The public QR resolver returns only a published memorial slug, then routes visitors to the existing public memorial page. Payments are not connected; video and voice files remain under the existing Premium access rules.

## Supabase setup

Database migrations are in `supabase/migrations`. Apply them in order. The existing Phase 2 tables are extended; do not run the initial schema a second time on an existing project.

For Phase 4, run `20261130000200_cemetery_management.sql` in the Supabase SQL Editor, then run `supabase/tests/verify_phase4.sql`. For Phase 5, run `20261130000300_interactive_cemetery_maps.sql` once after Phase 4, then run `supabase/tests/verify_phase5.sql`. The Phase 4/5 verification scripts create fictional records in a transaction and roll them back.

The geographic map uses Leaflet with OpenStreetMap tiles by default. Set `VITE_MAP_TILE_URL` only if you choose another compatible tile provider; keep the visible attribution and follow that provider's usage terms. No cemetery coordinate or plot position is fabricated. Administrators configure real coordinates and layout positions in `/admin/maps`. Visitors see only published cemetery maps. The internal route planner follows saved walkway connections and gives section/row/plot guidance when no connected route exists. See [map setup notes](supabase/README.md#phase-5-interactive-maps).

Run `npm run check:maps` to check the saved-walkway shortest-path and missing-route behavior without connecting to Supabase.

For Phase 6, after Phase 5, run `supabase/migrations/20261201000300_phase6_memorial_experience.sql` once in the Supabase SQL Editor, then run `supabase/tests/verify_phase6.sql`. In the app, open **Admin → Deceased records** to register a person, assign an existing plot, manage photos and Memory Journey events, and grant access to an existing family account. Family submissions remain private until an administrator approves them. Public access uses allowlisted views and signed photo URLs from the private `memorial-photos` bucket.

An administrator must be provisioned in `public.platform_admins` by a trusted project owner. Creating a normal account does not give it administrative access.

See [Supabase notes](supabase/README.md), [Phase 8 handoff](docs/PHASE8_HANDOFF.md), [development journal](docs/DEVELOPMENT_JOURNAL.md), and [deployment preparation](docs/DEPLOYMENT.md).

## Phase 7: secure QR memorials

The administrator QR registry is at `/admin/qr-codes`; the public camera scanner is at `/scan`; and printed QR destinations use `/q/<random-token>`. Apply `supabase/migrations/20261201000600_phase7_secure_qr_codes.sql`, run `supabase/tests/verify_phase7.sql`, and deploy the `qr-codes` Edge Function before using QR generation. The function validates platform-administrator sessions for list/create/revoke actions. Public token resolution returns only a published memorial slug. Raw tokens are generated randomly, used once to produce the QR, and never stored. If the QR image is lost, generate a replacement; this revokes the former printed code.

Set `SITE_URL` as a Supabase Edge Function secret after the production domain is known, and set `VITE_SITE_URL` to the same origin in Vercel. Until then, local testing uses the current app origin and those QR links should not be printed for real-world use. The in-page camera scanner uses the browser BarcodeDetector where available and loads ZXing from an ESM CDN as a fallback for browsers without native QR detection. Visitors can also scan a printed code with their normal phone camera. Camera access requires HTTPS outside localhost.

The `/scan` camera scanner uses native browser QR detection when available. For browsers without `BarcodeDetector`, the page loads ZXing from an ESM CDN as a fallback; the visitor's normal phone camera can also scan the QR's HTTPS URL directly. Review the Phase 7 setup checklist in `supabase/README.md` before using physical QR plaques.

## Phase 8: premium video and voice memories

Open a deceased record's **Manage memorial** page under **Admin → Deceased records**. The **Premium videos & voice notes** section lets an authorized cemetery administrator upload, preview, replace, publish/unpublish, edit, and delete MP4/WebM videos and MP3/M4A/OGG/WAV/WebM audio. Uploads are stored in the existing private `memorial-premium` bucket. Approved media appears as a title/description-only card on the public memorial; storage paths are not exposed by `public_memorial_media`.

Apply `supabase/migrations/20261201000700_phase8_memorial_media_management.sql` once and run `supabase/tests/verify_phase8.sql`. Deploy the hardened `premium-media-access` Edge Function with `npx supabase functions deploy premium-media-access`. Free visitors can see locked cards but cannot obtain a storage URL. The function requires an authenticated user with an active, unexpired Premium subscription and returns a five-minute signed URL only after validating the media, memorial publication, plot hierarchy, and private object path. The existing request/manual activation flow is not a payment gateway.


## Phase 9: Integration and production preparation

Phase 9 adds optional flashlight support to the QR scanner, stricter Premium media request validation, repeatable service-role read grants for the QR and Premium Edge Functions, and an additional SQL verifier. It also adds `docs/SYSTEM_ARCHITECTURE.md`, `docs/DATABASE_DOCUMENTATION.md`, and `docs/FINAL_TEST_REPORT.md`.

Run the source-level integration checks with:

```bash
npm run check:all
```

The checks do not replace the live Supabase, production build, real-device QR, or Free/Premium playback tests documented in `docs/FINAL_TEST_REPORT.md`.
