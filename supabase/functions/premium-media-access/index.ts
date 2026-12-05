import { createClient } from 'npm:@supabase/supabase-js@2'
// Stays in sync with the headers the Supabase client sends (avoids silent CORS preflight failures).
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors'

// One hour keeps long videos and seeking working; the link is still short-lived and per-request.
const SIGNED_URL_SECONDS = 3600

function respond(status: number, body: Record<string, unknown>) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  })
}

function getDefaultKey(dictionaryName: string, legacyName: string) {
  const rawDictionary = Deno.env.get(dictionaryName)
  if (rawDictionary) {
    try {
      const keys = JSON.parse(rawDictionary)
      if (typeof keys.default === 'string') return keys.default
    } catch {
      // Continue to the legacy environment variable for older Supabase projects.
    }
  }
  return Deno.env.get(legacyName)
}

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })
  if (request.method !== 'POST') return respond(405, { error: 'Use POST for this endpoint.' })

  const authorization = request.headers.get('Authorization')
  const token = authorization?.match(/^Bearer\s+(.+)$/i)?.[1]
  if (!token) return respond(401, { error: 'Sign in with a Premium account to access this memory.' })

  const supabaseUrl = Deno.env.get('SUPABASE_URL')
  const anonKey = getDefaultKey('SUPABASE_PUBLISHABLE_KEYS', 'SUPABASE_ANON_KEY')
  const serviceRoleKey = getDefaultKey('SUPABASE_SECRET_KEYS', 'SUPABASE_SERVICE_ROLE_KEY')
  if (!supabaseUrl || !anonKey || !serviceRoleKey) {
    return respond(500, { error: 'The server function is missing Supabase environment configuration.' })
  }

  const authClient = createClient(supabaseUrl, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
  const { data: authData, error: authError } = await authClient.auth.getUser(token)
  if (authError || !authData.user) return respond(401, { error: 'Your session is invalid or expired.' })

  let body: Record<string, unknown>
  try {
    body = await request.json()
  } catch {
    return respond(400, { error: 'Request body must be valid JSON.' })
  }
  if (typeof body.mediaId !== 'string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(body.mediaId)) {
    return respond(400, { error: 'A valid memorial media ID is required.' })
  }

  const adminClient = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
  const now = new Date().toISOString()
  const { data: subscriptions, error: subscriptionsError } = await adminClient
    .from('user_subscriptions')
    .select('plan_id, starts_at, expires_at')
    .eq('user_id', authData.user.id)
    .eq('status', 'active')
    .lte('starts_at', now)
    .gt('expires_at', now)

  if (subscriptionsError) return respond(500, { error: 'Could not verify the current subscription.' })
  if (!subscriptions?.length) return respond(403, { error: 'An active Premium subscription is required.' })

  const { data: premiumPlans, error: plansError } = await adminClient
    .from('subscription_plans')
    .select('id')
    .in('id', subscriptions.map((subscription) => subscription.plan_id))
    .eq('is_premium', true)
    .eq('is_active', true)
  if (plansError) return respond(500, { error: 'Could not verify the current subscription plan.' })
  if (!premiumPlans?.length) return respond(403, { error: 'An active Premium subscription is required.' })

  const { data: media, error: mediaError } = await adminClient
    .from('memorial_media')
    .select('id, deceased_record_id, media_kind, storage_path, approval_status')
    .eq('id', body.mediaId)
    .maybeSingle()
  if (mediaError) return respond(500, { error: 'Could not load this memorial memory.' })
  if (!media || media.approval_status !== 'approved' || !['video', 'voice_note'].includes(media.media_kind)) {
    return respond(404, { error: 'This approved memorial memory was not found.' })
  }
  // Keep object paths scoped to the memorial that owns the metadata row.
  if (typeof media.storage_path !== 'string' || !media.storage_path.startsWith(`${media.deceased_record_id}/`)) {
    return respond(404, { error: 'This memorial memory is unavailable.' })
  }

  const { data: deceased, error: deceasedError } = await adminClient
    .from('deceased_records')
    .select('id, status, archived_at, plot_id')
    .eq('id', media.deceased_record_id)
    .maybeSingle()
  if (deceasedError) return respond(500, { error: 'Could not verify the memorial publication status.' })
  if (!deceased || deceased.status !== 'published' || deceased.archived_at) {
    return respond(404, { error: 'This memorial is not publicly available.' })
  }

  const { data: plot, error: plotError } = await adminClient
    .from('plots').select('row_id, archived_at').eq('id', deceased.plot_id).maybeSingle()
  if (plotError || !plot || plot.archived_at) return respond(404, { error: 'This memorial location is unavailable.' })
  const { data: row, error: rowError } = await adminClient
    .from('rows').select('section_id, is_active').eq('id', plot.row_id).maybeSingle()
  if (rowError || !row?.is_active) return respond(404, { error: 'This memorial location is unavailable.' })
  const { data: section, error: sectionError } = await adminClient
    .from('sections').select('cemetery_id, is_active').eq('id', row.section_id).maybeSingle()
  if (sectionError || !section?.is_active) return respond(404, { error: 'This memorial is not publicly available.' })
  const { data: cemetery, error: cemeteryError } = await adminClient
    .from('cemeteries').select('status').eq('id', section.cemetery_id).maybeSingle()
  if (cemeteryError || cemetery?.status !== 'published') return respond(404, { error: 'This memorial is not publicly available.' })

  const { data: signed, error: signedError } = await adminClient.storage
    .from('memorial-premium')
    .createSignedUrl(media.storage_path, SIGNED_URL_SECONDS)
  if (signedError || !signed?.signedUrl) return respond(500, { error: 'Could not create a temporary media link.' })

  return respond(200, {
    signedUrl: signed.signedUrl,
    mediaKind: media.media_kind,
    expiresIn: SIGNED_URL_SECONDS,
  })
})
