# EverRest Phase 8 handoff

Phase 8 adds administrator-managed premium videos and voice notes while reusing the existing Phase 3 media table, private Storage bucket, public-safe media view, and subscription access function.

## Files added

- `src/services/adminMediaService.js`
- `scripts/check-phase8.mjs`
- `supabase/migrations/20261201000700_phase8_memorial_media_management.sql`
- `supabase/tests/verify_phase8.sql`

## Files updated

- `src/pages/admin/AdminMemorialManagePage.jsx`
- `src/pages/public/MemorialPage.jsx`
- `src/services/memorialService.js`
- `supabase/functions/premium-media-access/index.ts`
- `package.json`
- `README.md`
- `supabase/README.md`
- `docs/DEPLOYMENT.md`
- `docs/DEVELOPMENT_JOURNAL.md`

## Apply the database change

1. Back up the Supabase project before applying a production migration.
2. Open Supabase SQL Editor.
3. Run `supabase/migrations/20261201000700_phase8_memorial_media_management.sql` once.
4. Run `supabase/tests/verify_phase8.sql` and confirm it completes without an exception.

The migration adds `content_type` and `file_size_bytes` to the existing `memorial_media` table. It does not create another media table or another bucket.

## Deploy the updated playback function

From the repository root:

```bash
npx supabase login
npx supabase link --project-ref YOUR_PROJECT_REF
npx supabase functions deploy premium-media-access
```

Keep `verify_jwt = true` for `premium-media-access` in `supabase/config.toml`. Do not expose the service-role key in Vite environment variables.

## Test locally

```bash
npm install
npm run check:media
npm run check:qr
npm run check:maps
npm run dev
```

Open an existing deceased record's **Manage memorial** page. Use the **Premium videos & voice notes** section to upload small fictional test files. The existing private `memorial-premium` bucket has a 100 MiB limit and MIME allowlist.

## Test Free and Premium access

- As a signed-out visitor and as a signed-in Free account, open a published memorial. Approved video/audio labels should appear as locked cards. The browser must not receive a signed media URL.
- As an account with a current active Premium subscription, select **Play memory**. The Edge Function should issue a five-minute signed URL only after validating the user, subscription, publication state, and private object path.
- Use an administrator test subscription activation for demonstration only. It is not a real payment.
- Test that an expired/Free account is denied and that unpublished media cannot be played.

## Verification completed in the implementation workspace

- `npm run check:media`: passed.
- `npm run check:qr`: passed.
- `npm run check:maps`: passed.
- Babel syntax parsing: passed for 55 frontend JS/JSX files and the updated Edge Function.
- Full `npm run build`: not verified in the implementation workspace because the cached dependencies did not contain Rollup's Linux native optional package. Run the build on the user's Windows machine after `npm install`.
- Hosted SQL migration, Edge Function deployment, actual uploads, and browser playback: require the owner's Supabase project and must be completed manually.
