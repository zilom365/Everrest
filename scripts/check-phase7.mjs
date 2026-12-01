import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

const files = {
  migration: await readFile(new URL('../supabase/migrations/20261201000600_phase7_secure_qr_codes.sql', import.meta.url), 'utf8'),
  edge: await readFile(new URL('../supabase/functions/qr-codes/index.ts', import.meta.url), 'utf8'),
  routes: await readFile(new URL('../src/app/App.jsx', import.meta.url), 'utf8'),
  admin: await readFile(new URL('../src/pages/admin/AdminQrCodesPage.jsx', import.meta.url), 'utf8'),
  scanner: await readFile(new URL('../src/pages/public/QrScanPage.jsx', import.meta.url), 'utf8'),
  resolver: await readFile(new URL('../src/pages/public/QrResolvePage.jsx', import.meta.url), 'utf8'),
}

assert.match(files.migration, /REVOKE ALL ON TABLE public\.qr_codes FROM PUBLIC, anon, authenticated/i)
assert.match(files.migration, /GRANT EXECUTE ON FUNCTION public\.rotate_memorial_qr_code[\s\S]+TO service_role/i)
assert.match(files.edge, /crypto\.getRandomValues/)
assert.match(files.edge, /crypto\.subtle\.digest\('SHA-256'/)
assert.match(files.edge, /from\('public_memorials'\)[\s\S]+select\('public_slug'\)/)
assert.match(files.edge, /return respond\(200, \{ slug: memorial\.public_slug \}\)/)
assert.doesNotMatch(files.edge, /return respond\(200, \{[^}]*token_hash/i)
assert.match(files.routes, /path="scan" element=\{<QrScanPage \/>\}/)
assert.match(files.routes, /path="q\/:token" element=\{<QrResolvePage \/>\}/)
assert.match(files.routes, /path="qr-codes" element=\{<AdminQrCodesPage \/>\}/)
assert.match(files.admin, /createMemorialQrCode/)
assert.match(files.admin, /revokeMemorialQrCode/)
assert.match(files.admin, /downloadPng/)
assert.match(files.admin, /printQrCard/)
assert.match(files.scanner, /getUserMedia/)
assert.match(files.scanner, /BarcodeDetector/)
assert.match(files.scanner, /tokenFromQrText/)
assert.match(files.resolver, /resolveMemorialQrToken/)

console.log('Phase 7 static checks passed: private token storage, server-side token hashing, public-safe slug resolution, admin routes, scanner and QR registry are present.')
