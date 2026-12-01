# EverRest Phase 9 — Integration and quality-assurance report

## Scope

This report covers static integration checks and source inspection performed on the Phase 8-updated project, plus the Phase 9 hardening changes. It does not claim that the owner's hosted Supabase project, production Vercel deployment, physical phone camera, or payment flow was tested from this workspace.

## Automated checks executed

| Check | Result | Notes |
|---|---|---|
| `npm run check:maps` | PASS | Saved walkway route selection and disconnected-target behavior. |
| `npm run check:qr` | PASS | QR token storage/resolve and route wiring static checks. |
| `npm run check:media` | PASS | Upload, private-bucket and Premium playback source invariants. |
| `npm run check:phase9` | PASS | 19 static integration/security/configuration checks. |
| `npm run check:all` | PASS | All four checks above passed in sequence. |
| Babel parse of frontend JS/JSX and Edge Function TS | PASS | 63 source files parsed without syntax errors after Phase 9 edits. |
| `npm run check:supabase` | NOT RUN TO COMPLETION | Requires the owner's `.env.local`; secrets were not included in the uploaded ZIP. |
| `npm run build` | BLOCKED IN THIS WORKSPACE | Cached dependencies are missing `@rollup/rollup-linux-x64-gnu`; run `npm install` on the Windows development PC, then `npm run build`. |

## Changes made in Phase 9

- Added optional flashlight/torch control to the QR camera scanner. The control appears only when the active camera track reports torch support.
- Added UUID validation to the Premium media Edge Function request so malformed media IDs receive a safe 400 response.
- Added `20261202000100_phase9_edge_function_privileges.sql` to make server-side Edge Function read grants explicit and repeatable. This includes the public memorial view access and the cemetery hierarchy fields needed by QR resolution and Premium media validation.
- Added `supabase/tests/verify_phase9.sql` to check QR-table privacy, required service-role column access, private Premium storage and public-safe media view fields.
- Added `scripts/check-phase9.mjs` and `npm run check:phase9`.
- Added `npm run check:all` to run map, QR, media and Phase 9 static checks together.
- Added system architecture and database documentation.

## Security properties verified by source inspection/static checks

- QR tokens are generated server-side using cryptographically secure random bytes and stored as hashes.
- Browser roles do not directly read the QR token registry.
- Public QR resolution returns a slug only after active-token lookup.
- QR management actions validate the user's JWT and platform-admin membership inside the Edge Function.
- Premium playback validates the user's JWT, active subscription interval, Premium plan, approved media item, published memorial and cemetery hierarchy before creating a five-minute signed URL.
- The Premium bucket is configured as private in the migration source.
- The public Premium media view returns labels only and does not expose object paths or upload metadata.
- `.env*` files are ignored except `.env.example`; browser client source uses only the Supabase publishable/anonymous key configuration.
- Vercel SPA fallback is configured for React Router paths.

## Manual checks still required on the owner's accounts/devices

| Test | Status | How to complete |
|---|---|---|
| Apply Phase 9 SQL migration | PENDING | Run `supabase/migrations/20261202000100_phase9_edge_function_privileges.sql` once in the existing Supabase SQL Editor. |
| Run Phase 9 SQL verifier | PENDING | Run `supabase/tests/verify_phase9.sql` and confirm no exception. |
| Redeploy Premium Edge Function | PENDING | `npx supabase functions deploy premium-media-access` after linking the existing project. |
| Supabase connectivity | PENDING | Add the local `.env.local` values and run `npm run check:supabase`. |
| Windows production build | PENDING | Run `npm install` then `npm run build` in the project root on the Windows PC. |
| Real QR scan and revoked-token test | PENDING | Use an HTTPS deployed site and a real Android/iPhone camera. |
| Free/Premium media isolation | PENDING | Test with separate Free and active Premium accounts. |
| Upload/replace/delete media | PENDING | Test small fictional MP4/MP3 files as an administrator. |
| Deployed Vercel routes and refresh | PENDING | After deployment, open `/scan`, `/q/<token>` and memorial URLs directly, then refresh. |

## Known limitations

- The production build was not verified in this workspace because its shared Linux dependency cache lacks Rollup's platform-specific optional binary. This is an environment limitation, not a passed build.
- No `.env.local` was present, so this workspace could not contact the owner's Supabase project.
- Live SQL policies, Edge Function deployment, actual Storage uploads, real camera scanning, and playback were not executed against the owner's hosted project.
- The QR scanner uses the browser's native `BarcodeDetector` where available and a browser-loaded ZXing fallback otherwise; the fallback requires access to the configured external module CDN at runtime.
- Flashlight control is hardware/browser-dependent and is hidden when unsupported.
- Payment processing has not been implemented. Existing manual/test subscription activation is for demonstration only.

## Overall status

**Source-level Phase 9 integration checks: PASS.**

**Production readiness: NOT YET VERIFIED.** Complete the manual Supabase, Windows build, browser/device and live deployment checks above before describing the system as fully production-tested.
