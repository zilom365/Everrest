import { requireSupabase } from './supabaseClient.js'

/** Returns only published memorial fields from the safe public view. */
export async function fetchPublishedMemorialRecords({
  slug,
  cemeteryId,
  searchTerm,
  limit = 50,
} = {}) {
  const supabase = requireSupabase()
  const makeQuery = () => {
    let query = supabase.from('public_memorials').select('*').order('public_name', { ascending: true }).limit(limit)
    if (slug) query = query.eq('public_slug', slug)
    if (cemeteryId) query = query.eq('cemetery_id', cemeteryId)
    return query
  }

  if (searchTerm?.trim() && !slug) {
    const term = `%${searchTerm.trim()}%`
    const fields = ['public_name', 'cemetery_name', 'plot_number', 'section_name', 'row_label']
    const results = await Promise.all(fields.map((field) => makeQuery().ilike(field, term)))
    const failed = results.find((result) => result.error)
    if (failed?.error) throw failed.error
    return [...new Map(results.flatMap((result) => result.data ?? []).map((record) => [record.deceased_record_id, record])).values()]
  }

  const { data, error } = await makeQuery()
  if (error) throw error
  return data ?? []
}

/**
 * Returns approved memorial photos with short-lived signed URLs from the private bucket.
 * Storage RLS checks the photo approval and the published state before signing each URL.
 */
export async function fetchPublicMemorialPhotos(deceasedRecordId, { expiresIn = 3600 } = {}) {
  const supabase = requireSupabase()
  const { data: photos, error: photosError } = await supabase
    .from('public_memorial_photos')
    .select('id, deceased_record_id, storage_path, caption, alt_text, sort_order, is_profile, photo_date')
    .eq('deceased_record_id', deceasedRecordId)
    .order('sort_order', { ascending: true })

  if (photosError) throw photosError
  if (!photos?.length) return []

  const { data: signedPhotos, error: signedUrlError } = await supabase.storage
    .from('memorial-photos')
    .createSignedUrls(photos.map((photo) => photo.storage_path), expiresIn)

  if (signedUrlError) throw signedUrlError

  return photos.map((photo, index) => ({
    ...photo,
    signedUrl: signedPhotos?.[index]?.signedUrl ?? null,
  }))
}

/** Returns approved portrait images for current public search results. */
export async function fetchPublicMemorialProfilePhotos(recordIds, { expiresIn = 3600 } = {}) {
  if (!recordIds?.length) return {}
  const supabase = requireSupabase()
  const { data, error } = await supabase.from('public_memorial_photos')
    .select('id, deceased_record_id, storage_path, alt_text')
    .in('deceased_record_id', recordIds).eq('is_profile', true)
  if (error) throw error
  const rows = data ?? []
  if (!rows.length) return {}
  const { data: signed, error: signedError } = await supabase.storage.from('memorial-photos')
    .createSignedUrls(rows.map((row) => row.storage_path), expiresIn)
  if (signedError) throw signedError
  return Object.fromEntries(rows.map((row, index) => [row.deceased_record_id, { ...row, signedUrl: signed?.[index]?.signedUrl ?? null }]))
}

/** Returns only memorial messages approved by a cemetery administrator. */
export async function fetchPublicMemorialMessages(deceasedRecordId) {
  const { data, error } = await requireSupabase()
    .from('public_memorial_messages')
    .select('id, author_display_name, message_text, created_at')
    .eq('deceased_record_id', deceasedRecordId)
    .order('created_at', { ascending: true })
  if (error) throw error
  return data ?? []
}

/** Returns public memories without private file paths or media URLs. */
export async function fetchPublicMemoryJourney(deceasedRecordId) {
  const supabase = requireSupabase()
  const { data, error } = await supabase
    .from('public_memory_journey')
    .select('id, deceased_record_id, title, description, occurred_on, occurred_year, sort_order, photo_path, photo_caption, photo_alt_text')
    .eq('deceased_record_id', deceasedRecordId)
    .order('sort_order', { ascending: true })
  if (error) throw error
  const items = data ?? []
  const paths = items.filter((item) => item.photo_path).map((item) => item.photo_path)
  if (!paths.length) return items
  const { data: signed, error: signedError } = await supabase.storage.from('memorial-photos').createSignedUrls(paths, 3600)
  if (signedError) throw signedError
  let signedIndex = 0
  return items.map((item) => ({ ...item, photoUrl: item.photo_path ? signed?.[signedIndex++]?.signedUrl ?? null : null }))
}

export async function checkFamilyMemorialAccess(deceasedRecordId, userId) {
  const { data, error } = await requireSupabase()
    .from('memorial_family_permissions')
    .select('id')
    .eq('deceased_record_id', deceasedRecordId)
    .eq('user_id', userId)
    .maybeSingle()
  if (error) throw error
  return Boolean(data)
}

export async function listMyMemorialContributions(deceasedRecordId) {
  const { data, error } = await requireSupabase()
    .from('memorial_contributions')
    .select('id, contribution_type, moderation_status, created_at')
    .eq('deceased_record_id', deceasedRecordId)
    .order('created_at', { ascending: false })
  if (error) throw error
  return data ?? []
}

export async function submitMemorialContribution(values) {
  const { data, error } = await requireSupabase()
    .from('memorial_contributions')
    .insert(values)
    .select('id, contribution_type, moderation_status, created_at')
    .single()
  if (error) throw error
  return data
}

export async function uploadFamilyContributionPhoto(recordId, userId, file) {
  if (!file?.type?.startsWith('image/')) throw new Error('Choose an image file.')
  if (file.size > 10 * 1024 * 1024) throw new Error('Images must be 10 MB or smaller.')
  const extension = file.name.split('.').pop()?.toLowerCase()
  if (!['jpg', 'jpeg', 'png', 'webp', 'avif'].includes(extension)) throw new Error('Choose a JPG, PNG, WebP, or AVIF image.')
  const path = `${recordId}/${userId}/${crypto.randomUUID()}.${extension}`
  const { data, error } = await requireSupabase().storage.from('memorial-photos').upload(path, file, { contentType: file.type, upsert: false })
  if (error) throw error
  return data.path
}

/** Returns approved media labels only. The database view intentionally hides storage_path. */
export async function fetchPublicPremiumMedia(deceasedRecordId) {
  const supabase = requireSupabase()
  const { data, error } = await supabase
    .from('public_memorial_media')
    .select('id, deceased_record_id, media_kind, title, description, sort_order')
    .eq('deceased_record_id', deceasedRecordId)
    .order('sort_order', { ascending: true })
  if (error) throw error
  return data ?? []
}

/** The Edge Function validates identity, subscription dates, and publication before signing. */
export async function requestPremiumMediaUrl(mediaId) {
  const { data, error } = await requireSupabase().functions.invoke('premium-media-access', {
    body: { mediaId },
  })
  if (error) {
    if (error.context && typeof error.context.json === 'function') {
      let responseBody
      try { responseBody = await error.context.json() } catch { /* A gateway error may not contain JSON. */ }
      if (typeof responseBody?.error === 'string') throw new Error(responseBody.error)
    }
    throw error
  }
  if (data?.error) throw new Error(data.error)
  return data
}
