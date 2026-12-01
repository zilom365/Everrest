import { createClient } from '@supabase/supabase-js'

const configuredUrl = import.meta.env?.VITE_SUPABASE_URL?.trim()
// Supabase JS expects the project base URL, not the Data API's /rest/v1 URL.
const supabaseUrl = configuredUrl?.replace(/\/rest\/v1\/?$/, '').replace(/\/+$/, '')
const supabasePublicKey =
  import.meta.env?.VITE_SUPABASE_PUBLISHABLE_KEY?.trim() ||
  import.meta.env?.VITE_SUPABASE_ANON_KEY?.trim()

export const isSupabaseConfigured = Boolean(supabaseUrl && supabasePublicKey)

// VITE_* values are included in browser code. Only use a Supabase anon/publishable key here.
export const supabase = isSupabaseConfigured
  ? createClient(supabaseUrl, supabasePublicKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    })
  : null

export function requireSupabase() {
  if (!supabase) {
    throw new Error(
      'Supabase is not configured. Add VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY to .env.local, then restart Vite.',
    )
  }

  return supabase
}
