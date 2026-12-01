import { requireSupabase } from './supabaseClient.js'

async function unwrap(query) {
  const { data, error } = await query
  if (error) throw error
  return data
}

async function unwrapAll(query) {
  const pageSize = 1000
  const results = []
  for (let from = 0; ; from += pageSize) {
    const { data, error } = await query.range(from, from + pageSize - 1)
    if (error) throw error
    results.push(...(data ?? []))
    if (!data || data.length < pageSize) return results
  }
}

export async function fetchCemeteryStatistics() {
  const result = await unwrap(requireSupabase().from('admin_cemetery_statistics').select('*').single())
  return result
}

export async function listAdminCemeteries() {
  return unwrapAll(requireSupabase().from('cemeteries').select('*').order('name'))
}

export async function getAdminCemetery(id) {
  return unwrap(requireSupabase().from('cemeteries').select('*').eq('id', id).single())
}

export async function saveCemetery(values, id) {
  const query = id
    ? requireSupabase().from('cemeteries').update(values).eq('id', id)
    : requireSupabase().from('cemeteries').insert(values)
  return unwrap(query.select('*').single())
}

export async function archiveCemetery(id) {
  return unwrap(requireSupabase().from('cemeteries').update({ status: 'archived' }).eq('id', id).select('id').single())
}

export async function listAdminSections() {
  return unwrapAll(requireSupabase().from('sections').select('*').order('sort_order').order('name'))
}

export async function saveSection(values, id) {
  const query = id
    ? requireSupabase().from('sections').update(values).eq('id', id)
    : requireSupabase().from('sections').insert(values)
  return unwrap(query.select('*').single())
}

export async function listAdminRows() {
  return unwrapAll(requireSupabase().from('rows').select('*').order('sort_order').order('label'))
}

export async function saveRow(values, id) {
  const query = id
    ? requireSupabase().from('rows').update(values).eq('id', id)
    : requireSupabase().from('rows').insert(values)
  return unwrap(query.select('*').single())
}

export async function listAdminPlots() {
  return unwrapAll(requireSupabase().from('plots').select('*').order('plot_number'))
}

export async function listAdminPlotOccupancy() {
  return unwrapAll(requireSupabase().from('admin_plot_occupancy').select('plot_id, current_occupancy'))
}

export async function listPlotReservationRequests() {
  return unwrapAll(requireSupabase()
    .from('plot_reservation_requests')
    .select('id, plot_id, user_id, requester_name, requester_email, note, status, created_at')
    .eq('status', 'pending')
    .order('created_at', { ascending: true }))
}

export async function reviewPlotReservation(requestId, decision) {
  return unwrap(requireSupabase().rpc('review_plot_reservation', {
    p_request_id: requestId,
    p_decision: decision,
  }))
}

export async function savePlot(values, id) {
  const query = id
    ? requireSupabase().from('plots').update(values).eq('id', id)
    : requireSupabase().from('plots').insert(values)
  return unwrap(query.select('*').single())
}

export async function createPlotsForRow(rowId, plotCodes, capacity) {
  const records = plotCodes.map((plotCode) => ({
    row_id: rowId,
    plot_number: plotCode,
    plot_code: plotCode,
    capacity,
    status: 'available',
  }))
  return unwrap(requireSupabase().from('plots').insert(records).select('*'))
}

export async function archivePlot(id) {
  return unwrap(requireSupabase().from('plots').update({ archived_at: new Date().toISOString() }).eq('id', id).select('id').single())
}

export async function restorePlot(id) {
  return unwrap(requireSupabase().from('plots').update({ archived_at: null }).eq('id', id).select('id').single())
}

export async function listAssignableDeceasedRecords() {
  return unwrapAll(
    requireSupabase()
      .from('deceased_records')
      .select('id, public_name, public_slug, plot_id, status')
      .order('public_name'),
  )
}

export async function assignDeceasedRecord(recordId, plotId) {
  return unwrap(
    requireSupabase()
      .from('deceased_records')
      .update({ plot_id: plotId })
      .eq('id', recordId)
      .select('id, plot_id')
      .single(),
  )
}


export async function listAdminMapLayouts() {
  return unwrapAll(requireSupabase().from('cemetery_map_layouts').select('*').order('updated_at', { ascending: false }))
}

export async function getAdminMapLayout(cemeteryId) {
  return unwrap(requireSupabase().from('cemetery_map_layouts').select('*').eq('cemetery_id', cemeteryId).maybeSingle())
}

export async function saveAdminMapLayout(values, id) {
  const query = id
    ? requireSupabase().from('cemetery_map_layouts').update(values).eq('id', id)
    : requireSupabase().from('cemetery_map_layouts').upsert(values, { onConflict: 'cemetery_id' })
  return unwrap(query.select('*').single())
}

export async function listAdminMapFeatures(cemeteryId) {
  return unwrapAll(requireSupabase().from('cemetery_map_features').select('*').eq('cemetery_id', cemeteryId).order('created_at'))
}

export async function saveAdminMapFeature(values, id) {
  const query = id
    ? requireSupabase().from('cemetery_map_features').update(values).eq('id', id)
    : requireSupabase().from('cemetery_map_features').insert(values)
  return unwrap(query.select('*').single())
}

export async function deleteAdminMapFeature(id) {
  return unwrap(requireSupabase().from('cemetery_map_features').delete().eq('id', id).select('id').single())
}

export async function uploadCemeteryLayoutImage(cemeteryId, file) {
  const extension = file.name.split('.').pop()?.toLowerCase()
  if (!['jpg', 'jpeg', 'png', 'webp'].includes(extension)) throw new Error('Choose a JPG, PNG, or WebP site plan image.')
  if (file.size > 25 * 1024 * 1024) throw new Error('The site plan image must be 25 MB or smaller.')
  const path = `${cemeteryId}/${crypto.randomUUID()}.${extension}`
  const { data, error } = await requireSupabase().storage.from('cemetery-layouts').upload(path, file, { contentType: file.type, upsert: false })
  if (error) throw error
  return data.path
}

export async function updateCemeteryMapCoordinates(cemeteryId, latitude, longitude) {
  return unwrap(requireSupabase().from('cemeteries').update({ latitude, longitude }).eq('id', cemeteryId).select('id').single())
}
