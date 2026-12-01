import { requireSupabase } from './supabaseClient.js'

export function signInWithPassword(email, password) {
  return requireSupabase().auth.signInWithPassword({ email: email.trim(), password })
}

export function signUpWithPassword({ displayName, email, password }) {
  return requireSupabase().auth.signUp({
    email: email.trim(),
    password,
    options: { data: { display_name: displayName.trim() } },
  })
}

export function signOut() {
  return requireSupabase().auth.signOut()
}

export function requestPasswordReset(email) {
  return requireSupabase().auth.resetPasswordForEmail(email.trim(), {
    redirectTo: `${window.location.origin}/reset-password`,
  })
}

export function updatePassword(password) {
  return requireSupabase().auth.updateUser({ password })
}

export async function fetchOwnProfile(userId) {
  const { data, error } = await requireSupabase()
    .from('user_profiles')
    .select('user_id, display_name, avatar_url, created_at')
    .eq('user_id', userId)
    .maybeSingle()
  if (error) throw error
  return data
}

export async function updateOwnProfile(userId, { displayName, avatarUrl }) {
  const { data, error } = await requireSupabase()
    .from('user_profiles')
    .update({ display_name: displayName.trim() || null, avatar_url: avatarUrl.trim() || null })
    .eq('user_id', userId)
    .select('user_id, display_name, avatar_url, created_at')
    .single()
  if (error) throw error
  return data
}

export async function isPlatformAdministrator(userId) {
  const { data, error } = await requireSupabase()
    .from('platform_admins')
    .select('user_id')
    .eq('user_id', userId)
    .maybeSingle()

  if (error) throw error
  return Boolean(data)
}
