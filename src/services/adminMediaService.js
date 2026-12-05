import { requireSupabase } from './supabaseClient.js'

const BUCKET = 'memorial-premium'
const MAX_FILE_BYTES = 100 * 1024 * 1024
// Browsers report inconsistent MIME types (for example .m4a as audio/x-m4a, .wav as audio/x-wav,
// .mp3 as audio/mp3, or an empty string on some Windows setups). The file extension is therefore
// the source of truth, and each extension maps to the canonical type the private bucket allows.
const MEDIA_RULES = {
  video: {
    types: { mp4: 'video/mp4', webm: 'video/webm' },
    label: 'MP4 or WebM video',
  },
  voice_note: {
    types: { mp3: 'audio/mpeg', m4a: 'audio/mp4', ogg: 'audio/ogg', wav: 'audio/wav', webm: 'audio/webm' },
    label: 'MP3, M4A, OGG, WAV or WebM audio',
  },
}

function client() {
  return requireSupabase()
}

function validateMediaFile(mediaKind, file) {
  const rule = MEDIA_RULES[mediaKind]
  if (!rule) throw new Error('Choose either a video or a voice note.')
  if (!file) throw new Error('Choose a media file to upload.')
  if (file.size <= 0) throw new Error('The selected file is empty.')
  if (file.size > MAX_FILE_BYTES) throw new Error('Files must be 100 MB or smaller.')

  const extension = file.name.split('.').pop()?.toLowerCase()
  const contentType = rule.types[extension]
  if (!contentType) throw new Error(`Choose a supported file: ${rule.label}.`)

  return { extension, contentType }
}

async function makePreviewUrl(storagePath) {
  const { data, error } = await client().storage.from(BUCKET).createSignedUrl(storagePath, 600)
  if (error) throw error
  return data.signedUrl
}

export async function listAdminMemorialMedia(deceasedRecordId) {
  const { data, error } = await client()
    .from('memorial_media')
    .select('id, deceased_record_id, media_kind, storage_path, title, description, approval_status, sort_order, uploaded_by, content_type, file_size_bytes, created_at, updated_at')
    .eq('deceased_record_id', deceasedRecordId)
    .order('sort_order', { ascending: true })
    .order('created_at', { ascending: false })
  if (error) throw error

  return Promise.all((data ?? []).map(async (item) => {
    let previewUrl = null
    try { previewUrl = await makePreviewUrl(item.storage_path) } catch { /* Keep metadata visible if preview signing fails. */ }
    return { ...item, previewUrl }
  }))
}

export async function uploadAdminMemorialMedia(deceasedRecordId, {
  mediaKind,
  file,
  title,
  description,
  approvalStatus = 'approved',
  sortOrder = 0,
}) {
  const cleanTitle = title?.trim()
  if (!cleanTitle || cleanTitle.length > 180) throw new Error('Enter a title between 1 and 180 characters.')
  if (description && description.length > 1000) throw new Error('Descriptions must be 1,000 characters or fewer.')
  if (!['approved', 'pending'].includes(approvalStatus)) throw new Error('Choose a valid publication status.')

  const { extension, contentType } = validateMediaFile(mediaKind, file)
  const supabase = client()
  const { data: userResult, error: userError } = await supabase.auth.getUser()
  if (userError || !userResult?.user) throw new Error('Sign in with an authorized administrator account before uploading media.')

  const storagePath = `${deceasedRecordId}/${crypto.randomUUID()}.${extension}`
  const { error: uploadError } = await supabase.storage.from(BUCKET).upload(storagePath, file, {
    cacheControl: '3600',
    contentType,
    upsert: false,
  })
  if (uploadError) throw uploadError

  const { data, error } = await supabase.from('memorial_media').insert({
    deceased_record_id: deceasedRecordId,
    media_kind: mediaKind,
    storage_path: storagePath,
    title: cleanTitle,
    description: description?.trim() || null,
    approval_status: approvalStatus,
    sort_order: Number.isInteger(sortOrder) ? sortOrder : 0,
    uploaded_by: userResult.user.id,
    content_type: contentType,
    file_size_bytes: file.size,
  }).select('id, deceased_record_id, media_kind, storage_path, title, description, approval_status, sort_order, uploaded_by, content_type, file_size_bytes, created_at, updated_at').single()

  if (error) {
    // Avoid leaving an orphaned private object if its metadata row could not be saved.
    await supabase.storage.from(BUCKET).remove([storagePath]).catch(() => {})
    throw error
  }

  let previewUrl = null
  try { previewUrl = await makePreviewUrl(storagePath) } catch { /* A saved upload remains available in the list. */ }
  return { ...data, previewUrl }
}

export async function updateAdminMemorialMedia(mediaId, updates) {
  const payload = {}
  if (Object.hasOwn(updates, 'title')) {
    const title = updates.title?.trim()
    if (!title || title.length > 180) throw new Error('Enter a title between 1 and 180 characters.')
    payload.title = title
  }
  if (Object.hasOwn(updates, 'description')) {
    if (updates.description && updates.description.length > 1000) throw new Error('Descriptions must be 1,000 characters or fewer.')
    payload.description = updates.description?.trim() || null
  }
  if (Object.hasOwn(updates, 'approval_status')) {
    if (!['approved', 'pending', 'rejected'].includes(updates.approval_status)) throw new Error('Choose a valid publication status.')
    payload.approval_status = updates.approval_status
  }
  if (Object.hasOwn(updates, 'sort_order')) payload.sort_order = Number(updates.sort_order) || 0
  if (!Object.keys(payload).length) throw new Error('There are no changes to save.')

  const { data, error } = await client().from('memorial_media').update(payload).eq('id', mediaId)
    .select('id, deceased_record_id, media_kind, storage_path, title, description, approval_status, sort_order, uploaded_by, content_type, file_size_bytes, created_at, updated_at').single()
  if (error) throw error
  return data
}

export async function replaceAdminMemorialMedia(existingItem, file) {
  const { extension, contentType } = validateMediaFile(existingItem.media_kind, file)
  const supabase = client()
  const newPath = `${existingItem.deceased_record_id}/${crypto.randomUUID()}.${extension}`
  const { error: uploadError } = await supabase.storage.from(BUCKET).upload(newPath, file, {
    cacheControl: '3600',
    contentType,
    upsert: false,
  })
  if (uploadError) throw uploadError

  const { data, error } = await supabase.from('memorial_media').update({
    storage_path: newPath,
    content_type: contentType,
    file_size_bytes: file.size,
  }).eq('id', existingItem.id)
    .select('id, deceased_record_id, media_kind, storage_path, title, description, approval_status, sort_order, uploaded_by, content_type, file_size_bytes, created_at, updated_at').single()

  if (error) {
    await supabase.storage.from(BUCKET).remove([newPath]).catch(() => {})
    throw error
  }

  const { error: cleanupError } = await supabase.storage.from(BUCKET).remove([existingItem.storage_path])
  let previewUrl = null
  try { previewUrl = await makePreviewUrl(newPath) } catch { /* Metadata update has succeeded. */ }
  return { ...data, previewUrl, cleanupWarning: cleanupError?.message || null }
}

export async function deleteAdminMemorialMedia(item) {
  const supabase = client()
  const { error: storageError } = await supabase.storage.from(BUCKET).remove([item.storage_path])
  if (storageError) throw storageError
  const { data, error } = await supabase.from('memorial_media').delete().eq('id', item.id).select('id').single()
  if (error) throw error
  return data
}

export function formatMediaFileSize(bytes) {
  if (!Number.isFinite(Number(bytes)) || Number(bytes) < 0) return 'Unknown size'
  const size = Number(bytes)
  if (size < 1024 * 1024) return `${Math.max(1, Math.round(size / 1024))} KB`
  return `${(size / (1024 * 1024)).toFixed(1)} MB`
}
