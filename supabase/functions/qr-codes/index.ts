import { createClient } from 'npm:@supabase/supabase-js@2'
import QRCode from 'npm:qrcode@1.5.4'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

function respond(status: number, body: Record<string, unknown>) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  })
}

function getDefaultKey(dictionaryName: string, legacyName: string) {
  const rawDictionary = Deno.env.get(dictionaryName)
  if (rawDictionary) {
    try {
      const keys = JSON.parse(rawDictionary)
      if (typeof keys.default === 'string') return keys.default
    } catch {
      // Fall back for projects using the legacy environment variable.
    }
  }
  return Deno.env.get(legacyName)
}

function bytesToHex(bytes: Uint8Array) {
  return Array.from(bytes, (value) => value.toString(16).padStart(2, '0')).join('')
}

function bytesToBase64Url(bytes: Uint8Array) {
  let binary = ''
  for (const byte of bytes) binary += String.fromCharCode(byte)
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '')
}

async function hashToken(token: string) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token))
  return `\\x${bytesToHex(new Uint8Array(digest))}`
}

function normalizeSiteOrigin(value: unknown) {
  if (typeof value !== 'string' || value.length > 500) return null
  try {
    const parsed = new URL(value)
    const local = ['localhost', '127.0.0.1'].includes(parsed.hostname)
    if (parsed.protocol !== 'https:' && !(local && parsed.protocol === 'http:')) return null
    if (parsed.username || parsed.password || parsed.search || parsed.hash) return null
    return parsed.origin
  } catch {
    return null
  }
}

async function requirePlatformAdmin(request: Request, supabaseUrl: string, anonKey: string, serviceRoleKey: string) {
  const token = request.headers.get('Authorization')?.match(/^Bearer\s+(.+)$/i)?.[1]
  if (!token) return { error: respond(401, { error: 'Sign in as a platform administrator.' }) }

  const authClient = createClient(supabaseUrl, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
  const { data: authData, error: authError } = await authClient.auth.getUser(token)
  if (authError || !authData.user) return { error: respond(401, { error: 'Your session is invalid or expired.' }) }

  const adminClient = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
  const { data: adminRecord, error: adminCheckError } = await adminClient
    .from('platform_admins')
    .select('user_id')
    .eq('user_id', authData.user.id)
    .maybeSingle()

  if (adminCheckError) return { error: respond(500, { error: 'Could not verify administrator permissions.' }) }
  if (!adminRecord) return { error: respond(403, { error: 'Platform administrator access is required.' }) }
  return { user: authData.user, adminClient }
}

async function listQrCodes(adminClient: ReturnType<typeof createClient>) {
  const { data: codes, error } = await adminClient
    .from('qr_codes')
    .select('id, deceased_record_id, is_active, created_at, revoked_at')
    .order('created_at', { ascending: false })
  if (error) throw error

  const recordIds = [...new Set((codes ?? []).map((item) => item.deceased_record_id))]
  if (!recordIds.length) return []

  const { data: records, error: recordsError } = await adminClient
    .from('deceased_records')
    .select('id, public_name, public_slug, status, plot_id')
    .in('id', recordIds)
  if (recordsError) throw recordsError

  const plotIds = [...new Set((records ?? []).map((item) => item.plot_id).filter(Boolean))]
  const { data: plots, error: plotsError } = plotIds.length
    ? await adminClient.from('plots').select('id, plot_number, row_id').in('id', plotIds)
    : { data: [], error: null }
  if (plotsError) throw plotsError

  const rowIds = [...new Set((plots ?? []).map((item) => item.row_id).filter(Boolean))]
  const { data: rows, error: rowsError } = rowIds.length
    ? await adminClient.from('rows').select('id, label, section_id').in('id', rowIds)
    : { data: [], error: null }
  if (rowsError) throw rowsError

  const sectionIds = [...new Set((rows ?? []).map((item) => item.section_id).filter(Boolean))]
  const { data: sections, error: sectionsError } = sectionIds.length
    ? await adminClient.from('sections').select('id, name, cemetery_id').in('id', sectionIds)
    : { data: [], error: null }
  if (sectionsError) throw sectionsError

  const cemeteryIds = [...new Set((sections ?? []).map((item) => item.cemetery_id).filter(Boolean))]
  const { data: cemeteries, error: cemeteriesError } = cemeteryIds.length
    ? await adminClient.from('cemeteries').select('id, name').in('id', cemeteryIds)
    : { data: [], error: null }
  if (cemeteriesError) throw cemeteriesError

  const recordById = new Map((records ?? []).map((item) => [item.id, item]))
  const plotById = new Map((plots ?? []).map((item) => [item.id, item]))
  const rowById = new Map((rows ?? []).map((item) => [item.id, item]))
  const sectionById = new Map((sections ?? []).map((item) => [item.id, item]))
  const cemeteryById = new Map((cemeteries ?? []).map((item) => [item.id, item]))

  return (codes ?? []).map((code) => {
    const record = recordById.get(code.deceased_record_id)
    const plot = plotById.get(record?.plot_id)
    const row = rowById.get(plot?.row_id)
    const section = sectionById.get(row?.section_id)
    const cemetery = cemeteryById.get(section?.cemetery_id)
    return {
      id: code.id,
      deceased_record_id: code.deceased_record_id,
      is_active: code.is_active,
      status: code.is_active ? 'active' : 'revoked',
      created_at: code.created_at,
      revoked_at: code.revoked_at,
      deceased_name: record?.public_name ?? 'Unnamed memorial',
      public_slug: record?.public_slug ?? null,
      memorial_status: record?.status ?? 'unavailable',
      cemetery_name: cemetery?.name ?? null,
      section_name: section?.name ?? null,
      row_label: row?.label ?? null,
      plot_number: plot?.plot_number ?? null,
    }
  })
}

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })
  if (request.method !== 'POST') return respond(405, { error: 'Use POST for this endpoint.' })

  let body: Record<string, unknown>
  try {
    body = await request.json()
  } catch {
    return respond(400, { error: 'Request body must be valid JSON.' })
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL')
  const anonKey = getDefaultKey('SUPABASE_PUBLISHABLE_KEYS', 'SUPABASE_ANON_KEY')
  const serviceRoleKey = getDefaultKey('SUPABASE_SECRET_KEYS', 'SUPABASE_SERVICE_ROLE_KEY')
  if (!supabaseUrl || !anonKey || !serviceRoleKey) {
    return respond(500, { error: 'The QR function is missing Supabase environment configuration.' })
  }

  const action = body.action

  // Public resolution intentionally returns only the public memorial slug.
  if (action === 'resolve') {
    const token = body.token
    if (typeof token !== 'string' || !/^[A-Za-z0-9_-]{43}$/.test(token)) {
      return respond(404, { error: 'This QR code is invalid or no longer available.' })
    }
    const adminClient = createClient(supabaseUrl, serviceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    })
    try {
      const tokenHash = await hashToken(token)
      const { data: qr, error: qrError } = await adminClient
        .from('qr_codes')
        .select('deceased_record_id')
        .eq('token_hash', tokenHash)
        .eq('is_active', true)
        .maybeSingle()
      if (qrError) return respond(500, { error: 'Could not verify this QR code. Please try again.' })
      if (!qr) return respond(404, { error: 'This QR code is invalid or no longer available.' })

      const { data: memorial, error: memorialError } = await adminClient
        .from('public_memorials')
        .select('public_slug')
        .eq('deceased_record_id', qr.deceased_record_id)
        .maybeSingle()
      if (memorialError) return respond(500, { error: 'Could not open this memorial. Please try again.' })
      if (!memorial?.public_slug) return respond(404, { error: 'This memorial is not publicly available.' })

      return respond(200, { slug: memorial.public_slug })
    } catch {
      return respond(500, { error: 'Could not resolve this QR code.' })
    }
  }

  const admin = await requirePlatformAdmin(request, supabaseUrl, anonKey, serviceRoleKey)
  if ('error' in admin) return admin.error
  const adminClient = admin.adminClient
  const user = admin.user

  try {
    if (action === 'list') {
      return respond(200, { items: await listQrCodes(adminClient) })
    }

    if (action === 'create') {
      const recordId = body.deceasedRecordId
      if (typeof recordId !== 'string' || !/^[0-9a-f-]{36}$/i.test(recordId)) {
        return respond(400, { error: "Select a valid deceased person's record." })
      }

      const { data: memorial, error: memorialError } = await adminClient
        .from('public_memorials')
        .select('deceased_record_id, public_slug')
        .eq('deceased_record_id', recordId)
        .maybeSingle()
      if (memorialError) return respond(500, { error: 'Could not verify this memorial.' })
      if (!memorial) return respond(400, { error: 'Publish the memorial and its cemetery before generating a public QR code.' })

      const configuredSite = Deno.env.get('SITE_URL')
      const siteOrigin = normalizeSiteOrigin(configuredSite || body.siteUrl)
      if (!siteOrigin) {
        return respond(400, { error: 'Configure SITE_URL in Supabase Edge Function secrets, or provide the current HTTPS website address.' })
      }

      const randomBytes = new Uint8Array(32)
      crypto.getRandomValues(randomBytes)
      const rawToken = bytesToBase64Url(randomBytes)
      const tokenHash = await hashToken(rawToken)
      const qrUrl = new URL(`/q/${rawToken}`, siteOrigin).toString()
      const svg = await QRCode.toString(qrUrl, {
        type: 'svg',
        errorCorrectionLevel: 'H',
        margin: 4,
        width: 640,
        color: { dark: '#183d2e', light: '#ffffff' },
      })

      const { data: qrId, error: rotateError } = await adminClient.rpc('rotate_memorial_qr_code', {
        p_deceased_record_id: recordId,
        p_token_hash: tokenHash,
        p_created_by: user.id,
      })
      if (rotateError) return respond(400, { error: rotateError.message || 'Could not create the QR code.' })

      return respond(200, {
        id: qrId,
        qrUrl,
        svg,
        memorialSlug: memorial.public_slug,
        message: 'QR code created. The raw token is shown only in this response and is not stored.'
      })
    }

    if (action === 'revoke') {
      const qrCodeId = body.qrCodeId
      if (typeof qrCodeId !== 'string' || !/^[0-9a-f-]{36}$/i.test(qrCodeId)) {
        return respond(400, { error: 'Select a valid QR code.' })
      }
      const { data: revoked, error: revokeError } = await adminClient.rpc('revoke_memorial_qr_code', {
        p_qr_code_id: qrCodeId,
        p_revoked_by: user.id,
      })
      if (revokeError) return respond(400, { error: revokeError.message || 'Could not revoke this QR code.' })
      if (!revoked) return respond(404, { error: 'This QR code is already revoked or no longer exists.' })
      return respond(200, { ok: true })
    }

    return respond(400, { error: 'Unknown QR management action.' })
  } catch (error) {
    return respond(500, { error: error instanceof Error ? error.message : 'Unexpected QR service error.' })
  }
})
