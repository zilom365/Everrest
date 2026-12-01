import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { createClient } from '@supabase/supabase-js'

const envFile = fileURLToPath(new URL('../.env.local', import.meta.url))

function parseEnv(contents) {
  return Object.fromEntries(
    contents
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter((line) => line && !line.startsWith('#'))
      .map((line) => {
        const separator = line.indexOf('=')
        const name = line.slice(0, separator)
        const value = line.slice(separator + 1).trim().replace(/^['"]|['"]$/g, '')
        return [name, value]
      }),
  )
}

function isSecretKey(key) {
  if (key.startsWith('sb_secret_')) return true

  const payload = key.split('.')[1]
  if (!payload) return false

  try {
    const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'))
    return decoded.role === 'service_role'
  } catch {
    return false
  }
}

try {
  const values = parseEnv(await readFile(envFile, 'utf8'))
  const supabaseUrl = values.VITE_SUPABASE_URL
  const publicKey = values.VITE_SUPABASE_PUBLISHABLE_KEY || values.VITE_SUPABASE_ANON_KEY

  if (!supabaseUrl || !publicKey) {
    throw new Error('Add the Supabase URL and publishable key to .env.local first.')
  }
  if (isSecretKey(publicKey)) {
    throw new Error('A secret key is not safe for this browser client. Use the publishable key.')
  }

  const diagnosticFetch = async (input, init) => {
    try {
      return await fetch(input, init)
    } catch (error) {
      const detail = error.cause
        ? `${error.cause.code || 'no error code'} — ${error.cause.message}`
        : error.message
      console.error(`Underlying network request failed: ${detail}`)
      throw error
    }
  }

  const supabase = createClient(supabaseUrl, publicKey, {
    global: { fetch: diagnosticFetch },
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  })
  const { count, error } = await supabase
    .from('public_cemeteries')
    .select('id', { count: 'exact', head: true })

  if (error) throw error

  console.log(`Supabase connection passed. Published cemeteries visible: ${count ?? 0}.`)
} catch (error) {
  console.error(`Supabase connection check failed: ${error.message}`)

  // Node often wraps DNS, TLS, and connectivity errors in `cause`.
  // Print only the low-level error code/message; never print environment values.
  if (error.cause) {
    console.error(`Network detail: ${error.cause.code || 'no error code'} — ${error.cause.message}`)

    if (error.cause.errors) {
      for (const detail of error.cause.errors) {
        console.error(`Network detail: ${detail.code || 'no error code'} — ${detail.message}`)
      }
    }
  }

  process.exitCode = 1
}
