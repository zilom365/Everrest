import { requireSupabase } from './supabaseClient.js'

export async function fetchSubscriptionPlans() {
  const { data, error } = await requireSupabase()
    .from('subscription_plans')
    .select('id, slug, name, description, price_amount, currency, billing_interval, features, is_premium, sort_order')
    .eq('is_active', true)
    .order('sort_order', { ascending: true })
  if (error) throw error
  return data ?? []
}

export async function fetchMyLatestSubscription(userId) {
  const { data, error } = await requireSupabase()
    .from('user_subscriptions')
    .select('id, status, starts_at, expires_at, billing_interval, activation_source, created_at, subscription_plans(name, slug, is_premium, price_amount, currency)')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle()
  if (error) throw error
  return data
}

export function hasCurrentPremiumAccess(subscription, now = Date.now()) {
  return Boolean(
    subscription?.status === 'active'
      && subscription.subscription_plans?.is_premium
      && subscription.starts_at
      && new Date(subscription.starts_at).getTime() <= now
      && subscription.expires_at
      && new Date(subscription.expires_at).getTime() > now,
  )
}

export async function requestPremiumSubscription(userId, planId) {
  const { data, error } = await requireSupabase()
    .from('subscription_requests')
    .insert({ user_id: userId, plan_id: planId, status: 'pending' })
    .select('id, status, requested_at')
    .single()
  if (error) throw error
  return data
}

export async function fetchMySubscriptionRequests(userId) {
  const { data, error } = await requireSupabase()
    .from('subscription_requests')
    .select('id, status, requester_note, admin_note, requested_at, reviewed_at, subscription_plans(name, billing_interval)')
    .eq('user_id', userId)
    .order('requested_at', { ascending: false })
    .limit(20)
  if (error) throw error
  return data ?? []
}

export async function callAdminSubscriptionAction(body) {
  const { data, error } = await requireSupabase().functions.invoke('admin-subscriptions', { body })
  if (error) {
    // Supabase keeps an Edge Function's non-2xx response in error.context.
    // Read its safe JSON message so the admin page can show the actual cause.
    if (error.context && typeof error.context.json === 'function') {
      let responseBody
      try {
        responseBody = await error.context.json()
      } catch {
        // Some gateway errors do not return a JSON response body.
      }
      if (typeof responseBody?.error === 'string') throw new Error(responseBody.error)
    }
    throw error
  }
  if (data?.error) throw new Error(data.error)
  return data
}
