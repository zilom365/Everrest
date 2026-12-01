# EverRest Phase 7 handoff

## Added application routes

- `/admin/qr-codes` — protected administrator registry, generate/replace, revoke, preview, SVG/PNG download and printable card.
- `/scan` — public camera scanner, image scan fallback and manual QR URL entry.
- `/q/<token>` — public QR resolver. The Edge Function returns only the published memorial slug; the existing `/memorial/<slug>` route renders the existing public-safe memorial.

## Files added

- `src/services/qrCodeService.js`
- `src/pages/admin/AdminQrCodesPage.jsx`
- `src/pages/public/QrScanPage.jsx`
- `src/pages/public/QrResolvePage.jsx`
- `supabase/functions/qr-codes/index.ts`
- `supabase/migrations/20261201000600_phase7_secure_qr_codes.sql`
- `supabase/tests/verify_phase7.sql`
- `scripts/check-phase7.mjs`

## Apply and deploy

1. In Supabase SQL Editor, run the Phase 7 migration once:
   `supabase/migrations/20261201000600_phase7_secure_qr_codes.sql`
2. Run the SQL permission check:
   `supabase/tests/verify_phase7.sql`
3. Log in with the Supabase CLI, link the existing project, then deploy the Edge Function:
   `npx supabase functions deploy qr-codes --no-verify-jwt`
4. Set the canonical site URL after the Vercel domain is known:
   `npx supabase secrets set SITE_URL=https://YOUR-VERCEL-DOMAIN`
5. Set `VITE_SITE_URL` to the same origin in the Vercel frontend environment, then rebuild/redeploy.
6. Sign in as a provisioned platform administrator and open `/admin/qr-codes`.

## Important behavior

- QR generation is allowed only for a memorial currently visible through `public_memorials` (published memorial + published cemetery + active section).
- A 256-bit random token is generated on the server. Only the SHA-256 hash is saved to `qr_codes`.
- The raw token/QR URL is returned once to the administrator to render, download or print. If the image is lost, generate a replacement; the previous code is revoked immediately.
- Public resolution exposes only a memorial slug. It never returns private deceased details or storage paths.
- Admin list/create/revoke actions require a valid signed-in platform administrator. The public resolver is anonymous.
- The camera scanner uses native `BarcodeDetector` where available and loads ZXing from an ESM CDN as a fallback. The user's ordinary phone camera can also scan the printed HTTPS URL.

## Verification status in this handoff

- `npm run check:qr`: passed.
- `npm run check:maps`: passed.
- JS/JSX/Edge Function syntax transpilation: passed for 54 frontend JS/JSX files and the QR Edge Function source.
- `npm run build`: not run successfully because dependencies are not installed in this workspace (`vite: not found`). Registry network lookup previously failed (`EAI_AGAIN`).
- Hosted SQL migration, Edge Function deployment, live Supabase calls, QR camera tests and physical print tests: pending project-owner execution.
