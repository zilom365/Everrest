import { requireSupabase } from './supabaseClient.js'

async function invokeQrFunction(body) {
  const { data, error } = await requireSupabase().functions.invoke('qr-codes', { body })
  if (error) {
    let message = error.message || 'The QR service could not complete the request.'
    try {
      const payload = await error.context?.json?.()
      if (payload?.error) message = payload.error
    } catch {
      // Keep the SDK's original message when the response is not JSON.
    }
    throw new Error(message)
  }
  if (data?.error) throw new Error(data.error)
  return data
}

export async function listAdminQrCodes() {
  const data = await invokeQrFunction({ action: 'list' })
  return data.items ?? []
}

export function createMemorialQrCode(deceasedRecordId, siteUrl) {
  return invokeQrFunction({ action: 'create', deceasedRecordId, siteUrl })
}

export function revokeMemorialQrCode(qrCodeId) {
  return invokeQrFunction({ action: 'revoke', qrCodeId })
}

export async function resolveMemorialQrToken(token) {
  return invokeQrFunction({ action: 'resolve', token })
}
