# EverRest

### Remember Beautifully.

EverRest is a cemetery management and digital memorial application designed to help families locate resting places, preserve memories, and celebrate the lives of their loved ones.

The platform integrates interactive cemetery maps, digital memorials, QR-based navigation, subscription management, and administrative tools into a unified web application.

---

## Project Links

| Resource | Link |
|----------|------|
| 🌐 Live Website | [Visit EverRest](https://everrest.vercel.app) |
| 📘 Notion Development Journal | [View Project Documentation](https://app.notion.com/p/EverRest_Completed_Notion_Development_Journal-935eb879f6cd83aaa99a01f53e12566b?source=copy_link) |

## 🧪 Automated Testing and Continuous Integration

EverRest implements automated browser-based UI testing using
Playwright and GitHub Actions to verify application functionality
and detect regressions.

### Test Execution Results

| Metric | Result |
|---|---|
| Testing Framework | Playwright |
| Browser | Chromium |
| Total Test Cases | 20 |
| Passed | 20 |
| Failed | 0 |
| Flaky | 0 |
| Skipped | 0 |
| Success Rate | 100% |
| Execution Time | 27 seconds |
| Execution Date | 13 December 2026 |

### Automated Test Coverage

- Homepage and branding verification
- Navigation functionality
- Memorial search and validation
- Cemetery map navigation
- Login and registration validation
- Authentication error handling
- Password recovery navigation
- Guest access restrictions
- Mobile navigation functionality

### Continuous Integration

GitHub Actions automatically executes automated tests
and publishes interactive HTML reports through GitHub Pages.

The test suite uses simulated Supabase API responses
for repeatable testing without modifying production data.

### Testing Resources

- 📊 [Live Automation Testing Report](https://zilom365.github.io/Everrest/)
- 📄 [Automation Testing Documentation](docs/AUTOMATION_TESTING.md)
- 💻 [Playwright Test Scripts](tests/everrest.spec.js)
- ⚙️ [GitHub Actions Workflow](https://github.com/zilom365/Everrest/actions)
---

## Table of Contents

- [Project Overview](#project-overview)
- [Technology Stack](#technology-stack)
- [Key Features](#key-features)
- [User Interface and Animations](#user-interface-and-animations)
- [Run Locally](#run-locally)
- [Supabase Setup](#supabase-setup)
- [Phase 4: Cemetery Management](#phase-4-cemetery-management)
- [Phase 5: Interactive Cemetery Maps](#phase-5-interactive-cemetery-maps)
- [Phase 6: Digital Memorial Experience](#phase-6-digital-memorial-experience)
- [Phase 7: Secure QR Memorials](#phase-7-secure-qr-memorials)
- [Phase 8: Premium Video and Voice Memories](#phase-8-premium-video-and-voice-memories)
- [Phase 9: Integration and Production Preparation](#phase-9-integration-and-production-preparation)
- [Testing and Validation](#testing-and-validation)
- [Deployment](#deployment)
- [Security and Privacy](#security-and-privacy)
- [Project Documentation](#project-documentation)

---

## Project Overview

EverRest provides a digital solution for cemetery administration and memorial preservation.

It enables visitors to search for published memorial records, locate cemetery plots, explore interactive maps, and access digital memories through secure QR codes.

The application also provides administrative tools for managing cemetery structures, burial records, memorial content, family contributions, and subscription requests.

### Project Objectives

- Simplify cemetery record management.
- Help visitors locate resting places.
- Preserve personal and family memories digitally.
- Provide QR-based access to digital memorials.
- Improve cemetery navigation through interactive maps.
- Maintain privacy and controlled access to sensitive information.
- Provide a responsive and accessible user experience.

---

## Technology Stack

| Category | Technology |
|----------|------------|
| Frontend | React, JavaScript |
| Build Tool | Vite |
| Styling | Tailwind CSS |
| Animation | Motion for React, CSS Keyframes |
| Routing | React Router |
| Backend | Supabase Edge Functions |
| Database | PostgreSQL |
| Authentication | Supabase Auth |
| Storage | Supabase Storage |
| Interactive Maps | Leaflet, OpenStreetMap |
| QR Scanning | BarcodeDetector, ZXing |
| Icons | Lucide React |
| Package Manager | pnpm |
| Deployment | Vercel |
| Version Control | Git and GitHub |
| Documentation | Notion |

---

## Key Features

### 1. Public Directory Search

- Search published memorial records.
- Search cemeteries by name and location.
- Search by section, row and public plot number.
- Filter memorial records by cemetery and section.
- Browse paginated search results.
- Access published memorial profiles.

### 2. Authentication and Account Management

- Email and password registration.
- Secure user authentication through Supabase.
- Password recovery and reset.
- User profile management.
- Account-based subscription requests.
- Role-based administrative access.

### 3. Cemetery Management

- Cemetery creation and management.
- Section and row management.
- Burial plot management.
- Plot capacity management.
- Plot assignment and publication workflows.
- Cemetery hierarchy management.
- Public and private information controls.

### 4. Interactive Cemetery Maps

- Geographic cemetery maps.
- Published cemetery coordinates.
- Optional visitor location detection.
- External navigation and directions.
- Internal cemetery layouts.
- Burial plot search.
- Plot status legends.
- Saved walkway-based route calculation.
- Destination visualization.

### 5. Administrator Map Editor

- Geographic coordinate management.
- Private cemetery site-plan uploads.
- Section, row and plot positioning.
- Entrance configuration.
- Landmark management.
- Walkway junction management.
- Internal navigation configuration.

### 6. Digital Memorials

- Public memorial profiles.
- Deceased record management.
- Biography and personal information.
- Approved photo galleries.
- Memory Journey timeline.
- Memorial sharing.
- Optional grave navigation.
- Per-field privacy controls.

### 7. Secure QR Memorial System

- QR code generation for published memorials.
- Secure QR token generation.
- Administrator QR registry.
- QR code printing and downloading.
- QR code revocation and replacement.
- Browser-based QR scanning.
- Automatic memorial redirection.

### 8. Premium Video and Voice Memories

- Private video storage.
- Voice note uploads.
- Premium subscription-based playback.
- Temporary signed media URLs.
- Locked media cards for Free visitors.
- Administrator-controlled media publication.

### 9. Family Access and Contributions

- Administrator-managed family access.
- Private photo suggestions.
- Biography suggestions.
- Memory and event submissions.
- Family message submissions.
- Administrator approval before publication.

### 10. Subscription Management

- Free and Premium membership options.
- Subscription requests.
- Administrator subscription review.
- Manual subscription activation.
- Subscription status management.
- Premium content authorization.

Payment gateway integration is currently outside the implemented subscription workflow.

---

## User Interface and Animations

EverRest incorporates smooth animations and interactive visual feedback to provide a calm, accessible and responsive user experience.

### Implemented Animation Features

| Component | Animation |
|-----------|-----------|
| Buttons | Hover, lift, shadow and press effects |
| Navigation Bar | Entrance and animated underline |
| Mobile Navigation | Animated menu opening and closing |
| Homepage | Hero entrance and text reveal |
| Images | Smooth hover zoom |
| Content Sections | Scroll-triggered reveal |
| Page Navigation | Smooth page transitions |
| Authentication | Card entrance and input focus effects |
| Error Messages | Gentle shake animation |
| Success Messages | Fade-in feedback |
| Search Results | Sequential card entrance |
| Cemetery Maps | Marker highlights and information card animations |
| Loading Indicators | Request-based spinning indicators |

### Animation Principles

- Maintain the original visual identity.
- Preserve existing application functionality.
- Support desktop and mobile interactions.
- Respect reduced-motion accessibility preferences.
- Avoid unnecessary loading screens.
- Avoid artificial loading delays.
- Display loading indicators during actual asynchronous operations.

---

## Run Locally

### Prerequisites

Install the following software:

- Node.js LTS
- Git
- pnpm
- Visual Studio Code or another suitable code editor

### 1. Clone the Repository

```bash
git clone https://github.com/zilom365/Everrest.git
```

### 2. Navigate to the Project Directory

```bash
cd Everrest
```

### 3. Install pnpm

If pnpm is not already installed:

```bash
npm install -g pnpm@10
```

### 4. Install Dependencies

```bash
pnpm install
```

### 5. Configure Environment Variables

Copy `.env.example` to `.env.local`.

For Windows PowerShell:

```powershell
Copy-Item .env.example .env.local
```

For macOS or Linux:

```bash
cp .env.example .env.local
```

Configure the required environment variables:

```env
VITE_SUPABASE_URL=your_supabase_project_url
VITE_SUPABASE_PUBLISHABLE_KEY=your_supabase_publishable_key
```

Optional environment variables:

```env
VITE_MAP_TILE_URL=
VITE_SITE_URL=
```

Never place a Supabase secret key or service-role key in a `VITE_` variable or browser application code.

### 6. Start the Development Server

```bash
pnpm dev
```

### 7. Open the Application

Open the local URL printed by Vite, usually:

```text
http://localhost:5173/
```

Keep the terminal open while using the development server.

### 8. Create a Production Build

```bash
pnpm build
```

### 9. Preview the Production Build

```bash
pnpm preview
```

---

## Supabase Setup

Database migrations are located in:

```text
supabase/migrations/
```

Apply the migrations in their intended chronological order.

The existing Phase 2 database tables are extended by subsequent migrations.

Do not run the initial schema a second time on an existing project.

### Administrator Access

An administrator must be provisioned in:

```text
public.platform_admins
```

Administrator access must be granted by a trusted project owner.

Creating a normal user account does not automatically provide administrative privileges.

---

## Phase 4: Cemetery Management

Phase 4 introduces cemetery hierarchy management, burial plot organization, capacity management, record assignment and publication workflows.

### Database Migration

Run the following migration in the Supabase SQL Editor:

```text
supabase/migrations/20261130000200_cemetery_management.sql
```

### Verification

Execute:

```text
supabase/tests/verify_phase4.sql
```

The verification script creates fictional records within a transaction and rolls them back after testing.

---

## Phase 5: Interactive Cemetery Maps

Phase 5 introduces geographic cemetery maps, internal cemetery layouts and walkway-based navigation.

### Database Migration

Apply the following migration once after Phase 4:

```text
supabase/migrations/20261130000300_interactive_cemetery_maps.sql
```

### Verification

```text
supabase/tests/verify_phase5.sql
```

The verification script creates fictional records within a transaction and rolls them back.

### Map Configuration

The geographic map uses Leaflet with OpenStreetMap tiles by default.

Set the following variable only when using an alternative compatible tile provider:

```env
VITE_MAP_TILE_URL=
```

Maintain visible map attribution and follow the selected tile provider's usage terms.

Administrators configure actual geographic coordinates and internal layout positions through:

```text
/admin/maps
```

Visitors can access published cemetery maps only.

The internal route planner follows administrator-configured walkway connections and provides section, row and plot guidance when a connected route is unavailable.

The application does not fabricate cemetery coordinates or plot positions.

### Map Testing

```bash
pnpm run check:maps
```

This verifies saved-walkway shortest-path functionality and missing-route behavior without connecting to Supabase.

Additional information is available in the [Map Setup Notes](supabase/README.md#phase-5-interactive-maps).

---

## Phase 6: Digital Memorial Experience

Phase 6 introduces digital memorial profiles, photo galleries, Memory Journey events and family contributions.

### Database Migration

Apply the following migration once after Phase 5:

```text
supabase/migrations/20261201000300_phase6_memorial_experience.sql
```

### Verification

```text
supabase/tests/verify_phase6.sql
```

### Administrative Workflow

Navigate to:

**Admin → Deceased Records**

Administrators can:

- Register deceased individuals.
- Assign existing burial plots.
- Manage memorial photographs.
- Create Memory Journey events.
- Manage publication settings.
- Grant access to existing family accounts.
- Review family contributions.

Family submissions remain private until administrator approval.

Public access uses allowlisted database views and signed photo URLs from the private storage bucket:

```text
memorial-photos
```

---

## Phase 7: Secure QR Memorials

Phase 7 introduces secure QR-based memorial access.

### Application Routes

| Route | Purpose |
|-------|---------|
| `/admin/qr-codes` | Administrator QR registry |
| `/scan` | Public camera scanner |
| `/q/<random-token>` | QR destination resolver |

### Database Migration

```text
supabase/migrations/20261201000600_phase7_secure_qr_codes.sql
```

### Verification

```text
supabase/tests/verify_phase7.sql
```

### Deploy QR Edge Function

```bash
npx supabase functions deploy qr-codes
```

### QR Security

- Random 256-bit tokens.
- SHA-256 token hashing.
- Server-side token generation.
- Administrator authentication.
- QR code revocation.
- Published memorial validation.
- Restricted public token resolution.

Raw QR tokens are generated randomly and used to produce QR codes. Only their hashes are stored.

The public QR resolver returns a published memorial slug and redirects visitors to the existing memorial page.

If a QR image is lost, generating a replacement revokes the previous printed code.

### Production URL Configuration

Configure the following Supabase Edge Function secret:

```env
SITE_URL=https://everrest.vercel.app
```

Configure the corresponding Vercel environment variable:

```env
VITE_SITE_URL=https://everrest.vercel.app
```

Both values should reference the same production origin.

Local development can use the current application origin when these settings are unavailable.

QR codes generated using temporary development or preview URLs should not be printed for permanent real-world use.

### Camera Scanning

The browser scanner uses native `BarcodeDetector` functionality where available.

For unsupported browsers, ZXing is loaded from an ESM CDN as a fallback.

Visitors may also use their smartphone's default camera application to scan HTTPS QR links.

Camera access requires HTTPS outside localhost.

Review the Phase 7 setup checklist in the [Supabase Documentation](supabase/README.md) before using physical QR plaques.

---

## Phase 8: Premium Video and Voice Memories

Phase 8 introduces administrator-managed memorial video and audio content with Premium access restrictions.

### Administrative Workflow

Navigate to:

**Admin → Deceased Records → Manage Memorial → Premium Videos & Voice Notes**

Authorized administrators can:

- Upload media.
- Preview existing media.
- Replace media files.
- Edit titles and descriptions.
- Publish or unpublish media.
- Delete media.

### Supported Media Formats

| Media Type | Supported Formats |
|------------|-------------------|
| Video | MP4, WebM |
| Audio | MP3, M4A, OGG, WAV, WebM |

Media files are stored in the private Supabase storage bucket:

```text
memorial-premium
```

Approved media appears as title and description cards on public memorial pages.

Private storage paths are excluded from the public media view:

```text
public_memorial_media
```

### Database Migration

```text
supabase/migrations/20261201000700_phase8_memorial_media_management.sql
```

### Verification

```text
supabase/tests/verify_phase8.sql
```

### Deploy Premium Media Edge Function

```bash
npx supabase functions deploy premium-media-access
```

### Premium Access Rules

The Premium media Edge Function validates:

- User authentication.
- Active subscription status.
- Subscription expiration.
- Premium plan eligibility.
- Memorial publication status.
- Cemetery and plot hierarchy.
- Private media object paths.

Authorized Premium users receive temporary signed playback URLs valid for five minutes.

Free visitors can view locked media cards without receiving private storage URLs.

The existing subscription request and manual activation workflow does not process online payments.

---

## Phase 9: Integration and Production Preparation

Phase 9 improves application integration, production preparation, security validation and documentation.

### Implemented Improvements

- Optional flashlight support for QR scanning.
- Stricter Premium media request validation.
- Repeatable service-role read grants.
- QR Edge Function integration checks.
- Premium media access verification.
- Additional SQL verification.
- Cross-platform line-ending compatibility in static testing.
- Production deployment preparation.

### Database Migration

```text
supabase/migrations/20261202000100_phase9_edge_function_privileges.sql
```

### Verification

```text
supabase/tests/verify_phase9.sql
```

### Technical Documentation

- [System Architecture](docs/SYSTEM_ARCHITECTURE.md)
- [Database Documentation](docs/DATABASE_DOCUMENTATION.md)
- [Final Test Report](docs/FINAL_TEST_REPORT.md)

---

## Testing and Validation

EverRest includes automated source-level checks, database verification scripts and manual testing procedures.

### Run All Automated Checks

```bash
pnpm run check:all
```

### Individual Testing Commands

| Command | Purpose |
|---------|---------|
| `pnpm run check:maps` | Cemetery map and routing verification |
| `pnpm run check:qr` | QR functionality checks |
| `pnpm run check:media` | Premium media checks |
| `pnpm run check:phase9` | Static integration checks |
| `pnpm run check:supabase` | Supabase configuration checks |
| `pnpm build` | Production build verification |
| `pnpm preview` | Local production preview |

### Manual Testing Checklist

- User registration and login.
- Invalid authentication handling.
- Password recovery.
- Memorial directory search.
- Cemetery and section filtering.
- Search result pagination.
- Geographic cemetery maps.
- Internal plot navigation.
- QR code generation and scanning.
- Family contribution approval.
- Free and Premium content access.
- Administrator authorization.
- Responsive layouts.
- Animation behavior.
- Real-time loading indicators.
- Browser compatibility.

Automated source-level checks do not replace live Supabase testing, production builds, real-device QR verification or Free/Premium media playback testing.

See the [Final Test Report](docs/FINAL_TEST_REPORT.md) for additional testing details.

---

## Deployment

EverRest is deployed using Vercel with GitHub integration.

### Production Website

[https://everrest.vercel.app](https://everrest.vercel.app)

### Deployment Configuration

| Setting | Value |
|---------|-------|
| Hosting Platform | Vercel |
| Framework | Vite |
| Package Manager | pnpm |
| Build Command | `pnpm build` |
| Output Directory | `dist` |
| Production Branch | `main` |
| Database Provider | Supabase |

### Required Environment Variables

```env
VITE_SUPABASE_URL=
VITE_SUPABASE_PUBLISHABLE_KEY=
```

### Optional Environment Variables

```env
VITE_SITE_URL=
VITE_MAP_TILE_URL=
```

Configure the required variables separately for the intended Vercel environments.

Redeploy the application after modifying build-time environment variables.

### Deployment Workflow

1. Develop and test changes locally.
2. Create a feature branch.
3. Commit the updated source code.
4. Push the feature branch to GitHub.
5. Create a pull request.
6. Review automated checks and preview deployments.
7. Verify application functionality.
8. Merge approved changes into the main branch.
9. Verify the production deployment.

See [Deployment Preparation](docs/DEPLOYMENT.md) for additional information.

---

## Security and Privacy

EverRest incorporates access controls and privacy mechanisms to protect personal information and memorial content.

### Security Features

- Supabase authentication.
- Role-based administrative authorization.
- Row Level Security policies.
- Private media storage.
- Temporary signed media URLs.
- Hashed QR tokens.
- Controlled memorial publication.
- Per-field privacy settings.
- Administrator-approved family contributions.
- Premium subscription verification.

### Environment Security

The following files and directories should remain excluded from version control:

```text
.env
.env.local
.env.*.local
node_modules/
dist/
.pnpm-store/
supabase/functions/.env
supabase/.temp/
```

Supabase secret keys, service-role credentials, database passwords and other sensitive credentials must never be included in public repositories or frontend source code.

---

## Project Documentation

| Document | Description |
|----------|-------------|
| [Notion Development Journal](https://app.notion.com/p/EverRest_Completed_Notion_Development_Journal-935eb879f6cd83aaa99a01f53e12566b?source=copy_link) | Project development history and progress |
| [System Architecture](docs/SYSTEM_ARCHITECTURE.md) | Application structure and architecture |
| [Database Documentation](docs/DATABASE_DOCUMENTATION.md) | Database structure and relationships |
| [Development Journal](docs/DEVELOPMENT_JOURNAL.md) | Development phases and implementation notes |
| [Supabase Setup](supabase/README.md) | Database setup and configuration |
| [Phase 7 Handoff](docs/PHASE7_HANDOFF.md) | QR memorial implementation |
| [Phase 8 Handoff](docs/PHASE8_HANDOFF.md) | Premium media management |
| [Final Test Report](docs/FINAL_TEST_REPORT.md) | Testing procedures and verification |
| [Deployment Guide](docs/DEPLOYMENT.md) | Production deployment instructions |

---

## Future Enhancements

- Online payment gateway integration.
- Multilingual support.
- Advanced cemetery navigation.
- Additional accessibility improvements.
- Enhanced family collaboration.
- Advanced administrative analytics.
- Mobile application development.

---

<p align="center">
  <strong>EverRest</strong>
  <br>
  <em>Remember Beautifully.</em>
</p>

<p align="center">
  <a href="https://everrest.vercel.app">Live Website</a>
  ·
  <a href="https://app.notion.com/p/EverRest_Completed_Notion_Development_Journal-935eb879f6cd83aaa99a01f53e12566b?source=copy_link">Notion Documentation</a>
</p>
