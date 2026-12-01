# EverRest Supabase setup

The React app and SQL migrations are prepared for the Supabase project configured on your development machine. Credentials are intentionally not committed to Git. The browser uses only the Supabase project URL and publishable key from `.env.local`; privileged functions use the server-side Supabase runtime environment.

## Create a Supabase project

1. Sign in to the [Supabase Dashboard](https://supabase.com/dashboard) and create a project named `EverRest` (or choose the name you prefer).
2. Choose a region close to the people who will use the service. Save the database password somewhere secure; it is not needed by this frontend.
3. Open the project's **Connect** dialog or **Settings → API Keys**. Copy the **Project URL** and **publishable key** for the browser client. If the project only has a legacy `anon` key, it is also accepted. Never use a `service_role` or secret key in this React project. Supabase documents publishable keys for shipped browser code and secret keys for trusted server code. [API key guidance](https://supabase.com/docs/guides/getting-started/api-keys)
4. Open the project root's `.env.local` and fill in:

   ```dotenv
   VITE_SUPABASE_URL=https://your-project-ref.supabase.co
   VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_your-project-key
   ```

   `.env.local` is ignored by Git. Do not paste a secret/service-role key into it or commit it. Restart `npm run dev` after changing environment values.

## Apply the database files

In the Supabase Dashboard, open **SQL Editor**. Run the files below, in this order. Copy each complete file into a new SQL query and run it before moving to the next file:

1. `migrations/20261128000100_initial_schema.sql`
2. `migrations/20261128000200_rls_and_public_views.sql`
3. `migrations/20261128000300_private_memorial_photo_storage.sql`
4. `migrations/20261129000100_auth_subscriptions_and_premium_media.sql`
5. `migrations/20261130000100_service_role_subscription_reads.sql`
6. `migrations/20261130000200_cemetery_management.sql`
7. `seed.sql` (fictional development data, if you have not already seeded this project)
8. `migrations/20261130000300_interactive_cemetery_maps.sql`
9. `migrations/20261201000100_fix_public_map_walkway_view.sql` (follow-up view fix)

Then run `tests/verify_phase4.sql`. It checks the hierarchy security, unique row/plot codes, capacity enforcement, and automatic occupancy/status updates with fictional records that are rolled back. Apply the migration only once through the SQL Editor. If you later switch this already-initialized hosted project to Supabase CLI migrations, reconcile the existing remote migration history first.

### Phase 5: interactive maps

Run `migrations/20261130000300_interactive_cemetery_maps.sql` once after Phase 4. If that file has already been applied, run the small follow-up `migrations/20261201000100_fix_public_map_walkway_view.sql` instead; it only replaces the public map feature view. Then run `tests/verify_phase5.sql`. The verifier creates only fictional rows inside a transaction and rolls them back. The migration adds the private `cemetery-layouts` bucket, RLS-protected map tables, safe published-map views, and a location-opt-in plot reference on `public_memorials`.

At `/admin/maps`, an authorized administrator enters the real cemetery latitude/longitude and optional entrance coordinates, uploads a site plan, then clicks the plan to place existing sections, rows, plots, entrances, landmarks, and junctions. To represent a bend, add junctions and connect them with walkway segments. These saved segments are the only edges Smart Grave Navigator will use; an unconnected or unpositioned plot gets section/row/plot guidance instead of a guessed route. Public visitors see only a published cemetery's saved map.

The geographic map uses Leaflet and defaults to `https://tile.openstreetmap.org/{z}/{x}/{y}.png`, with visible OpenStreetMap attribution. Optionally set `VITE_MAP_TILE_URL` in `.env.local` to a compatible tile URL template. The standard OpenStreetMap tile service is best-effort and has no SLA; follow its [tile usage policy](https://operations.osmfoundation.org/policies/tiles/) and choose a hosted tile provider or self-hosted tiles if your expected traffic or commercial use requires it. Do not bulk-prefetch or download tiles. Leaflet reference: [Quick Start](https://leafletjs.com/examples/quick-start/).

The migrations create a **private** `memorial-photos` storage bucket. A photo can be read by a visitor only when its metadata is approved and its memorial and cemetery are published. The app creates short-lived signed URLs for those approved photos.

## Administrator role model

Phase 2 established `platform_admins` and cemetery memberships without exposing role changes to browser users. Phase 3 adds login and the trusted provisioning steps below. Platform admins can create cemeteries and assign cemetery memberships. Cemetery owners/administrators can manage their cemetery's records. Staff memberships do not grant record-management access yet.

## Verification

After applying the migrations and seed, run `tests/verify_database.sql` in the SQL Editor. Then run `tests/public_role_smoke.sql` to read the public views as the `anon` role. The verification file checks RLS, least-privilege grants, schema relationships, and the fictional seed data.

From the project root, run `npm run check:supabase` to check that `.env.local` can reach the published cemetery view using the browser-safe key. It prints a count only and never prints the key.

To confirm private information is blocked through the API, execute this separately in the SQL Editor and expect a permission error:

```sql
set role anon;
select * from public.deceased_private_details;
reset role;
```

The `anon` role can read only the whitelisted public columns in the base tables and public views. It has no SELECT access to private details or QR token hashes. Direct public queries also remain subject to RLS.

## Table relationships

- `auth.users` has one `user_profiles` row. `platform_admins` and `cemetery_memberships` attach trusted roles to real Auth users; profile data never grants a role.
- `cemeteries → sections → rows → plots` is a one-to-many chain. Plot references are unique within a row, and a trigger prevents a plot from exceeding its configured capacity.
- `plots → deceased_records` is one-to-many. Each deceased record has one `deceased_private_details` row and can have many photos, memory entries, QR records, and messages.
- `audit_logs` records inserts, updates, and deletes without copying sensitive field values.
- Public views expose an explicit list of approved fields. Cemetery/map/photo/journey views use `security_invoker`, so caller grants and RLS apply. `public_memorials` is a security-barrier allowlist view that hides the plot foreign key and only includes location fields when `show_location` is true. Exact dates, family contact details, private notes, and QR hashes are never included.

## Phase 3: authentication and subscriptions

The Phase 3 migration is additive. It reuses `auth.users`, `user_profiles`, and the protected `platform_admins` table created in Phase 2; it does not create a second account or role system.

Run `migrations/20261129000100_auth_subscriptions_and_premium_media.sql` once in the SQL Editor after the Phase 2 migrations. It creates configurable Free, Premium Monthly, and Premium Yearly plans. Premium prices and currencies intentionally remain unset until you choose them.

Then run `tests/verify_phase3.sql`. It checks table RLS, anonymous grants, server-only subscription activation RPCs, the private media bucket, and the safe public media view. `user_subscriptions` can be read by its owner but only the authorized Edge Function can activate or cancel it. `subscription_requests` are requests for manual review, not payments or access.

### Configure Supabase Auth redirects

In **Authentication → URL Configuration**:

1. Set the local Site URL to `http://localhost:5173` while developing.
2. Add `http://localhost:5173/**` to the allowed redirect URLs so email confirmation and password reset can return to the app.
3. Before deploying, add the Vercel site URL and its required preview URLs to the allowlist and set the production Site URL.
4. Keep email/password sign-in enabled. Email confirmation may remain enabled; new registrants are family members and are never made administrators by signup.

Supabase Auth only redirects to allowed redirect URLs; see [Supabase redirect URL configuration](https://supabase.com/docs/guides/auth/redirect-urls).

### Provision the first administrator

1. Register a family account at `/register` and confirm the email if confirmation is enabled.
2. In **Authentication → Users**, copy that account's real user UUID.
3. In SQL Editor, run this as the project owner, replacing the placeholder with that UUID:

   ```sql
   insert into public.platform_admins (user_id)
   values ('<actual-auth-user-uuid>'::uuid);
   ```

4. Sign in at `/admin/login`. No registration form can add a row to `platform_admins`.

### Deploy the protected Edge Functions

`supabase/functions/admin-subscriptions` and `supabase/functions/premium-media-access` validate the signed-in user. The admin function additionally checks `platform_admins` before listing accounts or changing subscription status. The media function checks active plan, start and expiry dates, memorial publication, and approval before issuing a five-minute signed URL from the private `memorial-premium` bucket.

Install the Supabase CLI as a development dependency if it is not installed, then run these commands from the project root:

```powershell
npm install --save-dev supabase
npx supabase login
npx supabase link --project-ref <your-project-ref>
npx supabase functions deploy admin-subscriptions
npx supabase functions deploy premium-media-access
```

The Edge Functions read their privileged key only from Supabase's server-side runtime environment. Never add a service-role/secret key to `.env.local`, Vite variables, or the React bundle. Function deployment details are in the [Supabase Edge Function deployment guide](https://supabase.com/docs/guides/functions/deploy).

### Account and access behavior

- Free public access needs no login and includes published memorial details, approved photographs, cemetery/plot information, and basic grave location.
- A signed-in family member can manage their own profile and submit a Premium request. They cannot create or edit subscription rows.
- Premium media metadata comes from `public_memorial_media`; that view omits storage paths. Playback requests a fresh signed URL from `premium-media-access` only after server validation. The private bucket has no public read policy.
- Signed URLs expire after five minutes. A URL already issued cannot be revoked instantly, but no new URL is issued once a subscription expires, is cancelled, or becomes inactive.
- Admin dashboard records and account emails are returned only by the admin-checked Edge Function. Activations are `manual_test`, expire after the selected interval, and are not payments.

### Phase 3 manual verification

After applying the migration and deploying both functions:

1. Test `/register`, email confirmation, `/login`, `/forgot-password`, and `/reset-password` with a family account.
2. Confirm `/profile` and `/my-subscription` work for that user and `/admin/subscriptions` redirects them away.
3. Confirm a family user can request Premium, but cannot update `user_subscriptions` directly in the API.
4. Sign in using the provisioned administrator at `/admin/login`, review a request, and choose **Approve with test access**. This grants manual test access only.
5. To test video and audio playback, first upload fictional test files to the private `memorial-premium` bucket under a path beginning with the published memorial UUID, then add approved `memorial_media` metadata using that exact path. The storage RLS policy permits upload only for an authorized cemetery administrator. On `/memorial/avery-lin` (or the matching test memorial), confirm Free visitors see locked video/voice cards. With active Premium, select Play and verify media is served through a five-minute signed URL. No sample binary media or fake playback records are included.
6. For expiry testing, use an administrator test activation and wait until `expires_at`, or use a disposable account and shorten its test expiry from the SQL Editor as project owner. The Edge Function must reject new signed URL requests once expired.
7. Run `tests/verify_phase3.sql`, then `npm run build`.

## Phase 4: cemetery management

The Phase 4 migration extends the existing `cemeteries`, `sections`, `rows`, and `plots` tables. It preserves `deceased_records.plot_id` as the existing assignment relationship and does not create a duplicate assignment table. The admin dashboard at `/admin` includes actual database counts and management pages for cemeteries, sections, rows, and plots. A published cemetery can be viewed at `/cemeteries/<slug>`; after Phase 5 setup, its internal map is at `/cemeteries/<cemetery-id>/map`.

The public cemetery view is an explicit allowlist. Anonymous users can query that view for published cemeteries, while direct access to cemetery contact columns remains unavailable. Contact fields appear in the public view only after an administrator opts to publish them. Cemetery hierarchy writes remain subject to the existing authenticated admin RLS policies.

For a manual UI pass after applying the migration, sign in with the provisioned administrator, create a draft cemetery, then add a section, row, and batch of plots. Edit and search each level, assign an existing deceased record to a plot with available capacity, and confirm the occupancy/status count refreshes. Verify duplicate codes and over-capacity assignments return database errors. Publish the cemetery to review its public detail page, and check that private contact fields stay hidden unless explicitly enabled. Then run `tests/verify_phase4.sql` and `npm run build`.

## Phase 6: deceased records and memorials

Run `migrations/20261201000300_phase6_memorial_experience.sql` once after the Phase 5 migrations, then run `tests/verify_phase6.sql`. This additive migration reuses `deceased_records.plot_id`, `deceased_private_details`, `memorial_photos`, and `memory_journey`. It does not create another plot-assignment relationship or replace existing tables. The migration adds per-field publication settings, archive state, photo profile metadata, Memory Journey image/year fields, administrator-granted family permissions, moderated contribution records, and guarded grant/review functions.

If Photographs or Memory Journey requests time out, also run `migrations/20261201000500_simplify_memorial_rls.sql` after the Phase 6 migration. It replaces recursive row-security joins with security-definer boolean checks for published memorial access and administrator writes. This keeps the same publication, archive, cemetery, photo-visibility, and administrator checks while preventing RLS from repeatedly expanding the cemetery hierarchy joins.

The administrator interface is at **Admin → Deceased records**. Create or edit a person and assign an existing plot. The database continues enforcing plot capacity and synchronizing occupancy. Save the record, then use **Photos, Memory Journey & family** to add approved images and life events, reorder events, grant contribution access to an existing account by email, and review suggestions. New records stay drafts until explicitly published.

Public memorials use `/memorial/<stable-slug>`. Only allowlisted fields appear in `public_memorials`; private details remain in `deceased_private_details`. Exact dates, place of birth, biography, personal description, location, photos, and Memory Journey events follow their individual visibility settings. Approved memorial photos and event photos use short-lived signed URLs from the existing private `memorial-photos` bucket. The database also checks publication and archive state before anonymous access.

Family contribution access is granted per memorial by an administrator to an existing signed-up account. Family members can submit a photo, biography suggestion, Memory Journey event, or memorial message. Submissions are private and pending until an authorized administrator approves or rejects them. Approval writes content into the corresponding existing public memorial table; rejection leaves it private. Public signup does not grant family permissions or administrator privileges.

### Phase 6 manual application checklist

1. Sign in as an administrator and create a draft deceased record assigned to a plot with available capacity. Confirm an over-capacity or invalid plot assignment is rejected by the database.
2. Save private details, leave some unknown fields blank, and keep the record as a draft. Confirm it is absent from `/find` and its public URL is unavailable.
3. Add a profile photograph and another gallery photograph with captions and accessible descriptions. Add two Memory Journey events, reorder them, and hide one. Preview the memorial, enlarge a photo, and confirm only approved public items appear.
4. Enable only selected privacy fields, publish the memorial, and review it in a signed-out/private browser session. Confirm hidden exact dates, private contact details, and private notes do not appear.
5. Use **Grant contribution access** with a second, existing family account. Sign in as that account, submit a biography suggestion, event, photo, and message. Confirm pending items do not appear on the public memorial.
6. Return as administrator and approve one contribution and reject another. Confirm only the approved content appears publicly and that the family page reports each moderation status.
7. Confirm plot occupancy and the memorial map link reflect the existing assigned plot. Test share/copy-link and location directions. Verify Premium-only video/audio still requires the existing signed-URL access flow.
8. Unpublish and archive the record. Confirm the memorial, photos, timeline, messages, and search result are no longer anonymously available.
9. Run `tests/verify_phase6.sql` and `npm run build`.



## Phase 7: secure QR memorials

1. Apply `migrations/20261201000600_phase7_secure_qr_codes.sql` once in the Supabase SQL Editor after the Phase 6 migrations. It reuses the existing `qr_codes` table, removes direct browser table access, and adds atomic service-role-only rotate/revoke functions.
2. Run `tests/verify_phase7.sql`. It verifies that anon/authenticated clients cannot read QR token hashes and only `service_role` can execute the token-management RPCs.
3. From the project root, deploy the function: `npx supabase functions deploy qr-codes --no-verify-jwt`. Gateway JWT verification is disabled only because the same function also handles anonymous public token resolution. Every create/list/revoke action still validates the user's bearer token with Supabase Auth and checks `platform_admins` on the server.
4. After choosing the final Vercel domain, set `SITE_URL` as a Supabase secret: `npx supabase secrets set SITE_URL=https://your-project.vercel.app`. Set the same origin as `VITE_SITE_URL` in Vercel frontend environment settings, then redeploy. Do not leave `VITE_SITE_URL` pointed at a placeholder or localhost when generating printed QR cards.
5. The administrator registry is `/admin/qr-codes`, the public scanner is `/scan`, and the printed URL route is `/q/<random-token>`. The QR function returns only the public memorial slug during token resolution; the existing memorial page then loads its established public-safe data. The raw token is not stored, so a lost QR image must be replaced by rotating the code, which immediately invalidates the old print.
6. The in-browser scanner uses native `BarcodeDetector` when the browser supports it and dynamically loads ZXing from an ESM CDN as a fallback. The normal iPhone/Android camera app can also scan the HTTPS QR URL without opening the EverRest scanner page. Camera access on the website requires HTTPS (except localhost).

### Phase 7 manual verification

- Sign in as a provisioned platform administrator and open **Admin → QR codes**. Generate a QR code for a published memorial whose cemetery is also published. Download both SVG and PNG, and print a test card.
- Open `/scan`, allow camera access after pressing **Start camera**, and scan the printed code. Also scan the same code with the phone's built-in camera app. Both should open the same `/memorial/<slug>` page.
- Generate a QR for a second fictional memorial and verify it opens only that memorial.
- Revoke the first code and verify its old printed copy resolves to the unavailable-memorial screen. Generate a replacement and verify the new code works.
- Try an invalid token and a URL from another domain; both must be rejected. Verify unpublished memorials cannot receive a public QR code.
- Run `tests/verify_phase7.sql`, then `npm run build`.


## Phase 8: Premium video and voice-note management

The Phase 3 schema already includes `memorial_media`, the private `memorial-premium` Storage bucket, administrator-only media object policies, the public-safe `public_memorial_media` view, and the `premium-media-access` Edge Function. Phase 8 reuses these; it does not create a second media table or bucket.

1. Apply `migrations/20261201000700_phase8_memorial_media_management.sql` once in the Supabase SQL Editor. It adds `content_type` and `file_size_bytes` metadata plus an index and validation constraints.
2. Run `tests/verify_phase8.sql`. It verifies RLS, the private bucket, safe public view columns, and administrator upload policy.
3. Deploy the function with `npx supabase functions deploy premium-media-access`. Keep JWT verification enabled as declared in `config.toml`. The function verifies the signed-in user, a currently active/unexpired Premium plan, media approval, published memorial/cemetery hierarchy, and media object path before returning a five-minute signed URL.
4. Sign in as an authorized cemetery administrator. Open a deceased record's **Manage memorial** screen and use **Premium videos & voice notes**. Upload a fictional MP4/WebM video and an MP3/M4A/OGG/WAV/WebM voice note. The browser validates supported MIME types/extensions and enforces a 100 MiB limit; the bucket also enforces its 100 MiB limit and allowed MIME list.
5. Uploaded items are published by default for Premium users, or can be uploaded as drafts by clearing the publish checkbox. Administrators can edit titles/descriptions, preview the private media, replace a file, publish/unpublish, or delete it. The file path stays private.
6. On a published memorial, anonymous/Free visitors see approved media labels and a locked card. They do not receive a signed URL. A signed-in active Premium subscriber can select **Play memory**; `premium-media-access` returns a five-minute signed URL after checking current subscription validity. The QR route uses the same memorial page and does not bypass these rules.

### Phase 8 manual verification

- Run `tests/verify_phase8.sql` after applying the migration.
- Upload a small fictional video and audio file from the administrator memorial-management page. Confirm each object is in the private `memorial-premium` bucket and its metadata is saved with correct media kind, MIME type and file size.
- Preview each object as an authorized administrator. Replace one file, unpublish it, publish it again, and delete a separate test item.
- As a signed-out visitor and a signed-in Free account, open the memorial and confirm the locked cards are visible but no playback URL is returned.
- As an active Premium test account, select Play for each media type and confirm playback starts through a signed URL. Test a Free or expired account directly against the function and confirm it is denied.
- Confirm unpublished media, archived/unpublished memorials, inactive sections/rows, archived plots, and unpublished cemeteries do not receive playback URLs.
- Run `npm run check:media` and `npm run build`.

The existing subscription flow uses manual/test activation; it is not a payment gateway. No real payment is processed by Phase 8.

## Phase 9 server-side privileges and verification

Run `migrations/20261202000100_phase9_edge_function_privileges.sql` after the Phase 8 migration. It records the explicit read privileges required by `qr-codes` and `premium-media-access` Edge Functions. It does not grant those privileges to `anon` or `authenticated`. Run `tests/verify_phase9.sql` to verify QR table privacy, service-role column access, Premium bucket privacy and the public-safe Premium media view.

After applying the migration, redeploy the updated Premium playback function with `npx supabase functions deploy premium-media-access`. Keep `verify_jwt = true` for this function. The QR function remains the deliberate `verify_jwt = false` exception because public phone-camera QR links are anonymous; it validates administrator JWTs and platform-admin membership for management actions internally.
