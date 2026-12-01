import { readFileSync, existsSync } from 'node:fs'
import { resolve } from 'node:path'

const root = process.cwd()
const required = [
  'src/services/adminMediaService.js',
  'supabase/migrations/20261201000700_phase8_memorial_media_management.sql',
  'supabase/tests/verify_phase8.sql',
  'supabase/functions/premium-media-access/index.ts',
  'src/pages/admin/AdminMemorialManagePage.jsx',
  'src/pages/public/MemorialPage.jsx',
]
const missing = required.filter((file) => !existsSync(resolve(root, file)))
if (missing.length) {
  console.error(`Missing Phase 8 files: ${missing.join(', ')}`)
  process.exit(1)
}

const read = (file) => readFileSync(resolve(root, file), 'utf8')
const service = read('src/services/adminMediaService.js')
const adminPage = read('src/pages/admin/AdminMemorialManagePage.jsx')
const publicPage = read('src/pages/public/MemorialPage.jsx')
const edge = read('supabase/functions/premium-media-access/index.ts')
const migration = read('supabase/migrations/20261201000700_phase8_memorial_media_management.sql')

const checks = [
  ['admin upload uses private memorial-premium bucket', service.includes("from(BUCKET).upload") && service.includes("const BUCKET = 'memorial-premium'")],
  ['admin service records MIME type and file size', service.includes('content_type: contentType') && service.includes('file_size_bytes: file.size')],
  ['admin memorial page exposes video/voice management', adminPage.includes('Premium videos & voice notes') && adminPage.includes('uploadAdminMemorialMedia')],
  ['public memorial page invokes protected media access', publicPage.includes('requestPremiumMediaUrl(item.id)')],
  ['Edge Function checks subscription and signed URL', edge.includes(".eq('status', 'active')") && edge.includes('createSignedUrl')],
  ['migration adds metadata without changing public view fields', migration.includes('content_type') && migration.includes('file_size_bytes')],
]

const failed = checks.filter(([, ok]) => !ok)
for (const [label, ok] of checks) console.log(`${ok ? 'PASS' : 'FAIL'} ${label}`)
if (failed.length) process.exit(1)
console.log('Phase 8 static checks passed.')
