import { requireSupabase } from './supabaseClient.js'

function client() { return requireSupabase() }

async function unwrap(query) {
  const { data, error } = await query
  if (error) throw error
  return data
}

async function unwrapAll(query) {
  const result = []
  for (let from = 0; ; from += 1000) {
    const { data, error } = await query.range(from, from + 999)
    if (error) throw error
    result.push(...(data ?? []))
    if (!data || data.length < 1000) return result
  }
}

export function listAdminDeceasedRecords() {
  return unwrapAll(client().from('deceased_records')
    .select('id, public_name, public_slug, plot_id, status, archived_at, created_at, updated_at')
    .order('public_name'))
}

export function getAdminDeceasedRecord(id) {
  return unwrap(client().from('deceased_records').select('*').eq('id', id).single())
}

export async function getAdminPrivateDetails(recordId) {
  const { data, error } = await client().from('deceased_private_details').select('*').eq('deceased_record_id', recordId).maybeSingle()
  if (error) throw error
  return data ?? { deceased_record_id: recordId }
}

export async function saveAdminDeceasedRecord(values, id) {
  const payload = { ...values }
  if (payload.status === 'published') payload.published_at = payload.published_at || new Date().toISOString()
  else payload.published_at = null
  if (payload.archived_at) payload.status = payload.status === 'published' ? 'unpublished' : payload.status
  const query = id
    ? client().from('deceased_records').update(payload).eq('id', id)
    : client().from('deceased_records').insert(payload)
  return unwrap(query.select('*').single())
}

export async function saveAdminPrivateDetails(recordId, values) {
  return unwrap(client().from('deceased_private_details').upsert({ ...values, deceased_record_id: recordId }, { onConflict: 'deceased_record_id' }).select('*').single())
}

export function listAdminMemorialPhotos(recordId) {
  return unwrapAll(client().from('memorial_photos').select('*').eq('deceased_record_id', recordId).order('is_profile', { ascending: false }).order('sort_order'))
}

export async function uploadAdminMemorialPhoto(recordId, file) {
  if (!file?.type?.startsWith('image/')) throw new Error('Choose an image file.')
  if (file.size > 10 * 1024 * 1024) throw new Error('Images must be 10 MB or smaller.')
  const extension = file.name.split('.').pop()?.toLowerCase()
  if (!['jpg', 'jpeg', 'png', 'webp', 'avif'].includes(extension)) throw new Error('Choose a JPG, PNG, WebP, or AVIF image.')
  const path = `${recordId}/${crypto.randomUUID()}.${extension}`
  const { data, error } = await client().storage.from('memorial-photos').upload(path, file, { contentType: file.type, upsert: false })
  if (error) throw error
  return data.path
}

export async function addAdminMemorialPhoto(values) {
  if (values.is_profile) {
    const { error } = await client().from('memorial_photos').update({ is_profile: false }).eq('deceased_record_id', values.deceased_record_id).eq('is_profile', true)
    if (error) throw error
  }
  return unwrap(client().from('memorial_photos').insert({ ...values, approval_status: 'approved', uploaded_by: (await client().auth.getUser()).data.user?.id }).select('*').single())
}

export async function updateAdminMemorialPhoto(photoId, values) {
  if (values.is_profile) {
    const { data: current, error: currentError } = await client().from('memorial_photos').select('deceased_record_id').eq('id', photoId).single()
    if (currentError) throw currentError
    const { error } = await client().from('memorial_photos').update({ is_profile: false }).eq('deceased_record_id', current.deceased_record_id).eq('is_profile', true)
    if (error) throw error
  }
  return unwrap(client().from('memorial_photos').update(values).eq('id', photoId).select('*').single())
}

export async function deleteAdminMemorialPhoto(photo) {
  const { error: storageError } = await client().storage.from('memorial-photos').remove([photo.storage_path])
  if (storageError) throw storageError
  return unwrap(client().from('memorial_photos').delete().eq('id', photo.id).select('id').single())
}

export async function signedMemorialPhotoUrl(path) {
  const { data, error } = await client().storage.from('memorial-photos').createSignedUrl(path, 3600)
  if (error) throw error
  return data.signedUrl
}

export function listAdminMemoryJourney(recordId) {
  return unwrapAll(client().from('memory_journey').select('*').eq('deceased_record_id', recordId).order('sort_order').order('created_at'))
}

export async function saveAdminMemoryEvent(values, eventId) {
  const query = eventId
    ? client().from('memory_journey').update(values).eq('id', eventId)
    : client().from('memory_journey').insert(values)
  return unwrap(query.select('*').single())
}

export async function deleteAdminMemoryEvent(eventId) {
  return unwrap(client().from('memory_journey').delete().eq('id', eventId).select('id').single())
}

export async function reorderAdminMemoryEvents(events) {
  for (const [index, event] of events.entries()) {
    const { error } = await client().from('memory_journey').update({ sort_order: index + 1 }).eq('id', event.id)
    if (error) throw error
  }
}

export function listAdminMemorialContributions(recordId) {
  return unwrapAll(client().from('memorial_contributions').select('*').eq('deceased_record_id', recordId).order('created_at', { ascending: false }))
}

export async function reviewAdminMemorialContribution(contributionId, decision) {
  return unwrap(client().rpc('review_memorial_contribution', { p_contribution_id: contributionId, p_decision: decision }))
}

export async function grantAdminMemorialFamilyAccess(recordId, email) {
  return unwrap(client().rpc('grant_memorial_family_access', { p_deceased_record_id: recordId, p_email: email.trim() }))
}

export async function listAdminMemorialFamilyAccess(recordId) {
  return unwrapAll(client().rpc('list_memorial_family_access', { p_deceased_record_id: recordId }))
}

export async function revokeAdminMemorialFamilyAccess(permissionId) {
  return unwrap(client().from('memorial_family_permissions').delete().eq('id', permissionId).select('id').single())
}

export async function getAdminMemorialHierarchy() {
  const [cemeteries, sections, rows, plots] = await Promise.all([
    unwrapAll(client().from('cemeteries').select('id, name, status').order('name')),
    unwrapAll(client().from('sections').select('id, cemetery_id, name, code, is_active').order('sort_order').order('name')),
    unwrapAll(client().from('rows').select('id, section_id, label, is_active').order('sort_order').order('label')),
    unwrapAll(client().from('plots').select('id, row_id, plot_number, status, capacity, archived_at').is('archived_at', null).order('plot_number')),
  ])
  return { cemeteries, sections, rows, plots }
}
