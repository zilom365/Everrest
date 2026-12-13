import { readFileSync, existsSync, readdirSync } from 'node:fs'
import { resolve } from 'node:path'

const root = process.cwd()
const requiredFiles = [
  'src/app/App.jsx',
  'src/context/AuthContext.jsx',
  'src/components/auth/RequireAuth.jsx',
  'src/pages/admin/AdminQrCodesPage.jsx',
  'src/pages/public/QrResolvePage.jsx',
  'src/pages/public/QrScanPage.jsx',
  'src/pages/admin/AdminMemorialManagePage.jsx',
  'src/pages/public/MemorialPage.jsx',
  'src/services/adminMediaService.js',
  'src/services/memorialService.js',
  'supabase/functions/qr-codes/index.ts',
  'supabase/functions/premium-media-access/index.ts',
  'supabase/migrations/20261202000100_phase9_edge_function_privileges.sql',
  'supabase/tests/verify_phase9.sql',
  'vercel.json',
  '.gitignore',
  '.env.example',
]
const missing = requiredFiles.filter((file) => !existsSync(resolve(root, file)))
if (missing.length) {
  console.error(`Missing Phase 9 files: ${missing.join(', ')}`)
  process.exit(1)
}
const read = (file) => readFileSync(resolve(root, file), 'utf8')
const app = read('src/app/App.jsx')
const auth = read('src/components/auth/RequireAuth.jsx')
const adminQr = read('supabase/functions/qr-codes/index.ts')
const qrPage = read('src/pages/admin/AdminQrCodesPage.jsx')
const qrScanner = read('src/pages/public/QrScanPage.jsx')
const mediaEdge = read('supabase/functions/premium-media-access/index.ts')
const mediaService = read('src/services/adminMediaService.js')
const memorialService = read('src/services/memorialService.js')
const memorialPage = read('src/pages/public/MemorialPage.jsx')
const phase3MediaMigration = read('supabase/migrations/20261129000100_auth_subscriptions_and_premium_media.sql').replace(/\r\n/g, '\n')
const phase6Migration = read('supabase/migrations/20261201000300_phase6_memorial_experience.sql')
const phase8Migration = read('supabase/migrations/20261201000700_phase8_memorial_media_management.sql')
const phase9Migration = read('supabase/migrations/20261202000100_phase9_edge_function_privileges.sql')
const config = read('supabase/config.toml')
const gitignore = read('.gitignore')
const vercel = read('vercel.json')
const verifySql = read('supabase/tests/verify_phase9.sql')

const checks = [
  ['public QR resolve and scanner routes exist', app.includes('path="scan"') && app.includes('path="q/:token"')],
  ['QR management is nested under authenticated platform-admin routes', app.includes('path="admin" element={<RequireAuth adminOnly>') && app.includes('path="qr-codes"') && auth.includes('isPlatformAdmin')],
  ['QR raw tokens are generated server-side with secure randomness', adminQr.includes('crypto.getRandomValues') && adminQr.includes('crypto.subtle.digest')],
  ['QR registry does not expose raw token hashes to browser code', !qrPage.includes('token_hash') && !qrPage.includes('service_role')],
  ['QR scanner validates the EverRest origin before opening links', qrScanner.includes('allowedOrigins()') && qrScanner.includes("url.origin") && qrScanner.includes('url.pathname.match') && qrScanner.includes('A-Za-z0-9_-]{43}')],
  ['QR scanner includes optional device flashlight support', qrScanner.includes('getCapabilities') && qrScanner.includes('applyConstraints')],
  ['QR gateway JWT exception is deliberate and handled internally', config.includes('[functions.qr-codes]') && config.includes('verify_jwt = false') && adminQr.includes('auth.getUser(token)') && adminQr.includes(".from('platform_admins')")],
  ['Premium playback verifies identity and subscription dates', mediaEdge.includes('auth.getUser(token)') && mediaEdge.includes(".eq('status', 'active')") && mediaEdge.includes(".lte('starts_at', now)") && mediaEdge.includes(".gt('expires_at', now)")],
  ['Premium playback verifies plan status and memorial publication', mediaEdge.includes(".eq('is_premium', true)") && mediaEdge.includes("deceased.status !== 'published'") && mediaEdge.includes("cemetery?.status !== 'published'") && mediaEdge.includes('valid memorial media ID')],
  ['Premium media uses temporary signed URLs from a private bucket', mediaEdge.includes(".from('memorial-premium')") && mediaEdge.includes('createSignedUrl(media.storage_path, SIGNED_URL_SECONDS)') && phase3MediaMigration.includes("'memorial-premium',\n  'memorial-premium',\n  false")],
  ['Public media view excludes private storage path and upload metadata', memorialService.includes(".from('public_memorial_media')") && !memorialService.includes("select('id, deceased_record_id, media_kind, title, description, sort_order, storage_path") && !/create\s+or\s+replace\s+view\s+public\.public_memorial_media[\s\S]*?storage_path/i.test(phase3MediaMigration)],
  ['Admin media upload validates file type, size and uses private bucket', mediaService.includes('MAX_FILE_BYTES = 100 * 1024 * 1024') && mediaService.includes("const BUCKET = 'memorial-premium'") && mediaService.includes('validateMediaFile')],
  ['Free visitor receives media labels rather than a storage URL', memorialPage.includes('Locked for Free visitors') && memorialService.includes(".select('id, deceased_record_id, media_kind, title, description, sort_order')")],
  ['Phase 8 metadata migration leaves private media metadata out of public view', phase8Migration.includes('content_type') && phase8Migration.includes('file_size_bytes') && phase8Migration.includes('does not create a second bucket')],
  ['Phase 9 migration persists Edge Function least-privilege grants', phase9Migration.includes('public.public_memorials TO service_role') && phase9Migration.includes('public.user_subscriptions TO service_role') && phase9Migration.includes('public.memorial_media TO service_role')],
  ['Phase 9 database verifier checks QR and media access boundaries', verifySql.includes('Browser roles must not read or mutate QR token hashes') && verifySql.includes('bucket must exist and remain private') && verifySql.includes('storage_path')],
  ['Vercel provides React Router SPA fallback', vercel.includes('"destination": "/index.html"')],
  ['Git ignores local environment and secret files', gitignore.includes('.env*') && gitignore.includes('!.env.example') && gitignore.includes('supabase/functions/.env')],
  ['No service-role key is referenced by browser application code', (() => {
    const scan = (directory) => readdirSync(resolve(root, directory), { withFileTypes: true }).every((entry) => {
      const file = `${directory}/${entry.name}`
      if (entry.isDirectory()) return scan(file)
      if (!/\.(?:js|jsx|ts|tsx|mjs)$/.test(entry.name)) return true
      const source = read(file)
      return !/SUPABASE_SERVICE_ROLE_KEY|VITE_SUPABASE_SERVICE_ROLE|sb_secret_[A-Za-z0-9_-]+/.test(source)
    })
    return scan('src')
  })()],
]

let failed = 0
for (const [label, ok] of checks) {
  console.log(`${ok ? 'PASS' : 'FAIL'} ${label}`)
  if (!ok) failed += 1
}
if (failed) {
  console.error(`Phase 9 checks failed: ${failed} of ${checks.length}`)
  process.exit(1)
}
console.log(`Phase 9 static integration checks passed (${checks.length} checks).`)
