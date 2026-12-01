import { createClient } from 'npm:@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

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
  if (!token) return respond(401, { error: 'Sign in as a platform administrator.' })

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

  const adminClient = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
  const { data: adminRecord, error: adminCheckError } = await adminClient
    .from('platform_admins')
    .select('user_id')
    .eq('user_id', authData.user.id)
    .maybeSingle()

  if (adminCheckError) return respond(500, { error: 'Could not verify administrator permissions.' })
  if (!adminRecord) return respond(403, { error: 'Platform administrator access is required.' })

  let body: Record<string, unknown>
  try {
    body = await request.json()
  } catch {
    return respond(400, { error: 'Request body must be valid JSON.' })
  }

  const action = body.action
  if (action === 'dashboard') {
    const [usersResult, profileResult, planResult, subscriptionResult, requestResult] = await Promise.all([
      adminClient.auth.admin.listUsers({ page: 1, perPage: 1000 }),
      adminClient.from('user_profiles').select('user_id, display_name, created_at'),
      adminClient.from('subscription_plans').select('*').order('sort_order'),
      adminClient.from('user_subscriptions')
        .select('id, user_id, plan_id, status, starts_at, expires_at, billing_interval, activation_source, created_at')
        .order('created_at', { ascending: false }),
      adminClient.from('subscription_requests')
        .select('id, user_id, plan_id, status, requester_note, admin_note, requested_at, reviewed_at')
        .order('requested_at', { ascending: false }),
    ])
    const errors = [usersResult.error, profileResult.error, planResult.error, subscriptionResult.error, requestResult.error]
      .filter(Boolean)
    if (errors.length) return respond(500, { error: 'Could not load the administrator subscription dashboard.' })

    const profileById = new Map((profileResult.data ?? []).map((profile) => [profile.user_id, profile]))
    const now = Date.now()
    const users = (usersResult.data.users ?? []).map((user) => ({
      id: user.id,
      email: user.email ?? '',
      created_at: user.created_at,
      display_name: profileById.get(user.id)?.display_name ?? user.user_metadata?.display_name ?? '',
    }))
    const subscriptions = (subscriptionResult.data ?? []).map((subscription) => ({
      ...subscription,
      status: subscription.status === 'active'
        ? new Date(subscription.expires_at).getTime() <= now
          ? 'expired'
          : new Date(subscription.starts_at).getTime() > now
            ? 'pending'
            : 'active'
        : subscription.status,
    }))

    return respond(200, {
      users,
      plans: planResult.data ?? [],
      subscriptions,
      requests: requestResult.data ?? [],
    })
  }

  if (action === 'activate') {
    const { userId, planId, requestId } = body
    if (typeof userId !== 'string' || typeof planId !== 'string') {
      return respond(400, { error: 'A user and Premium plan are required.' })
    }
    const { data, error } = await adminClient.rpc('admin_activate_subscription', {
      p_user_id: userId,
      p_plan_id: planId,
      p_admin_id: authData.user.id,
      p_request_id: typeof requestId === 'string' ? requestId : null,
    })
    if (error) return respond(400, { error: error.message })
    return respond(200, { subscriptionId: data, activationSource: 'manual_test' })
  }

  if (action === 'cancel') {
    if (typeof body.subscriptionId !== 'string') return respond(400, { error: 'A subscription ID is required.' })
    const { error } = await adminClient.rpc('admin_cancel_subscription', {
      p_subscription_id: body.subscriptionId,
      p_admin_id: authData.user.id,
    })
    if (error) return respond(400, { error: error.message })
    return respond(200, { ok: true })
  }

  if (action === 'decline') {
    if (typeof body.requestId !== 'string') return respond(400, { error: 'A request ID is required.' })
    const { error } = await adminClient.rpc('admin_decline_subscription_request', {
      p_request_id: body.requestId,
      p_admin_id: authData.user.id,
      p_admin_note: typeof body.adminNote === 'string' ? body.adminNote.slice(0, 1000) : null,
    })
    if (error) return respond(400, { error: error.message })
    return respond(200, { ok: true })
  }

  return respond(400, { error: 'Unknown administrator action.' })
})
