import { requireSupabase } from './supabaseClient.js'

async function getRows(query) {
  const { data, error } = await query

  if (error) throw error
  return data ?? []
}

async function getAllRows(query) {
  const pageSize = 1000
  const rows = []
  for (let from = 0; ; from += pageSize) {
    const { data, error } = await query.range(from, from + pageSize - 1)
    if (error) throw error
    rows.push(...(data ?? []))
    if (!data || data.length < pageSize) return rows
  }
}

/** Performs a small read against the public API to verify URL, key, migrations, and connectivity. */
export async function checkSupabaseConnection() {
  const supabase = requireSupabase()
  const { error } = await supabase.from('public_cemeteries').select('id').limit(1)

  if (error) throw error
  return true
}

/** Returns published cemeteries through the safe public view. */
export function fetchCemeteries({ limit = 100 } = {}) {
  const supabase = requireSupabase()

  return getRows(
    supabase
      .from('public_cemeteries')
      .select('*')
      .order('name', { ascending: true })
      .limit(limit),
  )
}

/** Returns one published cemetery through the allowlisted public view. */
export async function fetchPublicCemeteryBySlug(slug) {
  const { data, error } = await requireSupabase()
    .from('public_cemeteries')
    .select('*')
    .eq('slug', slug)
    .maybeSingle()

  if (error) throw error
  return data
}

export async function fetchPublicCemeteryById(cemeteryId) {
  const { data, error } = await requireSupabase()
    .from('public_cemeteries')
    .select('*')
    .eq('id', cemeteryId)
    .maybeSingle()
  if (error) throw error
  return data
}

export function fetchPublishedCemeteriesForMap() {
  return getAllRows(requireSupabase()
    .from('public_cemeteries')
    .select('id, name, slug, description, street_address, city, region, country_code, country_name, latitude, longitude, cover_image_url')
    .order('name', { ascending: true }))
}

export async function fetchPublicCemeteryMap(cemeteryId) {
  const supabase = requireSupabase()
  const [cemetery, layoutResult, sections, features] = await Promise.all([
    fetchPublicCemeteryById(cemeteryId),
    supabase.from('public_cemetery_map_layouts').select('*').eq('cemetery_id', cemeteryId).maybeSingle(),
    getAllRows(supabase.from('public_sections').select('*').eq('cemetery_id', cemeteryId).order('sort_order')),
    getAllRows(supabase.from('public_cemetery_map_features').select('*').eq('cemetery_id', cemeteryId)),
  ])
  if (layoutResult.error) throw layoutResult.error
  const sectionIds = sections.map((section) => section.id)
  const rows = sectionIds.length
    ? await getAllRows(supabase.from('public_rows').select('id, section_id, label, sort_order').in('section_id', sectionIds).order('sort_order'))
    : []
  const rowIds = rows.map((row) => row.id)
  const plots = rowIds.length
    ? await getAllRows(supabase.from('public_plots').select('*').in('row_id', rowIds).order('plot_number'))
    : []
  return {
    cemetery,
    layout: layoutResult.data,
    sections,
    rows,
    plots,
    features: features.filter((feature) => !feature.section_id || sectionIds.includes(feature.section_id))
      .filter((feature) => !feature.row_id || rowIds.includes(feature.row_id)),
  }
}

export function fetchPublicMapLayouts() {
  return getAllRows(requireSupabase().from('public_cemetery_map_layouts').select('cemetery_id, entrance_latitude, entrance_longitude, entrance_label'))
}

export async function fetchPublicMemorialsInCemetery(cemeteryId, searchTerm = '') {
  let query = requireSupabase()
    .from('public_memorials')
    .select('deceased_record_id, public_slug, public_name, cemetery_id, cemetery_name, cemetery_slug, section_name, row_label, plot_number, plot_id')
    .eq('cemetery_id', cemeteryId)
    .order('public_name', { ascending: true })
  if (searchTerm.trim()) query = query.ilike('public_name', `%${searchTerm.trim()}%`)
  return getAllRows(query)
}

export async function fetchPublicMemorialBySlugInCemetery(cemeteryId, slug) {
  const { data, error } = await requireSupabase()
    .from('public_memorials')
    .select('deceased_record_id, public_slug, public_name, cemetery_id, cemetery_name, cemetery_slug, section_name, row_label, plot_number, plot_id')
    .eq('cemetery_id', cemeteryId)
    .eq('public_slug', slug)
    .maybeSingle()
  if (error) throw error
  return data
}

export async function fetchMyPlotReservation(plotId) {
  const { data, error } = await requireSupabase()
    .from('plot_reservation_requests')
    .select('id, plot_id, status, created_at, reviewed_at')
    .eq('plot_id', plotId)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle()
  if (error) throw error
  return data
}

export async function requestPlotReservation(plotId, note = '') {
  const { data, error } = await requireSupabase()
    .from('plot_reservation_requests')
    .insert({ plot_id: plotId, note: note.trim() || null })
    .select('id, plot_id, status, created_at')
    .single()
  if (error) throw error
  return data
}

export async function getPublicLayoutImageUrl(path) {
  if (!path) return null
  const { data, error } = await requireSupabase().storage.from('cemetery-layouts').createSignedUrl(path, 3600)
  if (error) throw error
  return data.signedUrl
}

/** Returns public sections for a published cemetery. */
export function fetchSections(cemeteryId, { limit = 250 } = {}) {
  const supabase = requireSupabase()

  return getRows(
    supabase
      .from('public_sections')
      .select('*')
      .eq('cemetery_id', cemeteryId)
      .order('sort_order', { ascending: true })
      .limit(limit),
  )
}

/** Returns public rows for a section. */
export function fetchRows(sectionId, { limit = 500 } = {}) {
  const supabase = requireSupabase()

  return getRows(
    supabase
      .from('public_rows')
      .select('*')
      .eq('section_id', sectionId)
      .order('sort_order', { ascending: true })
      .limit(limit),
  )
}

/** Returns public plot/map fields for a row. */
export function fetchPlots(rowId, { limit = 1000 } = {}) {
  const supabase = requireSupabase()

  return getRows(
    supabase
      .from('public_plots')
      .select('*')
      .eq('row_id', rowId)
      .order('plot_number', { ascending: true })
      .limit(limit),
  )
}
