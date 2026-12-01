# EverRest system architecture

## Overview

EverRest is a React single-page application backed by Supabase. The client is deployed as a static Vite build on Vercel. Supabase provides PostgreSQL, authentication, Row Level Security, private/public-safe views, object storage, and Edge Functions.

## Application layers

### Frontend

- React 19 and React Router provide public, account, subscription, and administrator routes.
- Vite builds the application into `dist/`.
- Tailwind CSS provides the existing forest-green, sage, and warm-ivory interface.
- Leaflet supports the geographical cemetery map; the internal plot plan uses saved layout coordinates and features.
- Browser APIs support optional geolocation and QR camera scanning. Camera access is requested only after a visitor starts the scanner. Flashlight controls appear only when the current camera reports torch support.

### Supabase data layer

- PostgreSQL stores cemetery hierarchy, records, memberships, subscriptions, memorial content, QR hashes, and map configuration.
- RLS and explicit grants limit direct client operations.
- Public-facing views expose only approved fields for published records.
- `memorial-photos` and `memorial-premium` are storage buckets with different policies. Premium media remains private.

### Edge Functions

| Function | Gateway JWT | Responsibility |
|---|---|---|
| `qr-codes` | Disabled deliberately | Public QR-token resolution; management actions validate the bearer token and platform-admin membership inside the function. |
| `premium-media-access` | Enabled | Validate a signed-in user, active Premium subscription, media approval, memorial publication and cemetery hierarchy before creating a short-lived signed URL. |
| `admin-subscriptions` | Enabled | Perform administrator-only subscription actions. |

The QR endpoint is the intentional exception to gateway JWT verification because a phone camera opens a public QR URL without a logged-in session. The function itself validates administrator JWTs for create/list/revoke actions and returns only a memorial slug for valid public tokens.

## Main user journeys

### Public visitor

1. Opens the landing page or cemetery directory.
2. Searches for a published memorial or chooses a cemetery.
3. Views public memorial details and approved photographs.
4. Opens the cemetery map and grave location where map data is configured.
5. Scans a grave QR code. The QR token is validated server-side and resolves to one published memorial.
6. Sees video/audio labels. Free visitors cannot obtain premium media URLs.

### Premium member

1. Signs in.
2. Opens a published memorial.
3. Requests a video or voice note.
4. The Premium Edge Function checks the actual subscription record and plan in PostgreSQL.
5. The function returns a five-minute signed URL for an approved media object in the private bucket.

### Administrator

1. Signs in through the protected admin route.
2. The frontend checks platform-admin status for dashboard access.
3. Manages cemeteries, plots, memorials, media, QR codes and subscription records.
4. Database RLS and server-side Edge Function checks enforce authorization independently of frontend controls.

## Deployment model

- GitHub is the source repository.
- Vercel serves the Vite `dist/` build and `vercel.json` rewrites application routes to `index.html`.
- Supabase is the hosted backend.
- Notion is the intended project-journal destination; the Markdown journal remains the portable source until a Notion page is actually created.

Only the Supabase project URL and publishable/anonymous key belong in `VITE_*` browser variables. Service-role/secret keys must remain in the Supabase server-side environment.
