# EverRest database documentation

This document summarizes the current migration-defined database areas. The SQL files under `supabase/migrations/` remain the authoritative schema source.

## Cemetery hierarchy

- `cemeteries`: public cemetery identity, address, coordinates, publication state and map image reference.
- `sections`: section belongs to a cemetery.
- `rows`: row belongs to a section.
- `plots`: plot belongs to a row and stores capacity, status and normalized map coordinates.
- `deceased_records`: published/public memorial fields and relationship to a plot.
- `deceased_private_details`: private details that are not included in public memorial views.

The hierarchy is `cemeteries → sections → rows → plots → deceased_records`. Plot capacity and occupancy constraints are enforced by the database/application workflow.

## Authentication and authorization

- `user_profiles`: profile associated with `auth.users`.
- `platform_admins`: separately provisioned platform-administrator allowlist.
- `cemetery_memberships`: cemetery-scoped staff roles.
- `memorial_family_permissions`: explicit family access to a memorial.
- `memorial_contributions`: private, moderated family submissions.

Do not grant administrator roles through a public sign-up form. RLS helpers and server-side functions are part of the authorization model.

## Subscription and media data

- `subscription_plans`: Free and Premium plans and their configurable features/pricing.
- `user_subscriptions`: user, plan, status, start and expiry timestamps, and activation source.
- `subscription_requests`: manual plan requests; a request is not a payment or an active subscription.
- `memorial_media`: video and voice-note metadata. Object paths are stored here but are not exposed by `public_memorial_media`.
- `memorial_photos`: approved photo metadata and paths. The photo bucket is accessed through the approved-photo policies and short-lived signed URLs.
- `memory_journey`: life-event timeline metadata.
- `memorial_messages`: moderated public remembrance messages.

The `memorial-premium` storage bucket must remain private. Playback must go through `premium-media-access`, which checks the current subscription and media publication before signing a URL.

## QR data

- `qr_codes`: private token registry. The table stores a SHA-256 hash, not the raw token. Browser roles must not select the table.
- `rotate_memorial_qr_code` and `revoke_memorial_qr_code`: service-role-only database functions used by the `qr-codes` Edge Function.
- `/q/:token`: stable public URL pattern; the function resolves an active token to a public memorial slug.

A raw QR token is returned only at generation time. Regenerating a code revokes the previous active code. Printed QR codes should only be generated after a canonical HTTPS site URL is configured.

## Cemetery map data

The interactive map migrations add saved map layouts and map features, including entrances, plot positions and walkway/navigation data. Internal routing must only use administrator-configured walkways; when there is no saved path, the UI should present section/row/plot guidance instead of inventing a route.

## Public-safe views

Public pages query views such as:

- `public_cemeteries`
- `public_memorials`
- `public_memorial_photos`
- `public_memory_journey`
- `public_memorial_messages`
- `public_memorial_media`

These views and their grants are intentionally narrower than the underlying tables. In particular, `public_memorial_media` must never expose `storage_path`, `content_type`, or `file_size_bytes`.

## Migration order and production caution

Apply migration files in timestamp order to a new environment. The original hosted project was previously updated via the Supabase SQL Editor, so reconcile migration history before using `supabase db push` on that existing project. Back up production before applying migrations. Do not reset the database to make migrations pass.
