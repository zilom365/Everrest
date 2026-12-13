import { useEffect, useMemo, useState } from 'react'
import { Link, useLocation, useParams, useSearchParams } from 'react-router-dom'
import { ArrowLeft, LocateFixed, MapPin, Search } from 'lucide-react'
import LeafletMapCanvas from '../../components/maps/LeafletMapCanvas.jsx'
import { useAuth } from '../../context/AuthContext.jsx'
import { fetchMyPlotReservation, fetchPublicCemeteryMap, fetchPublicMemorialBySlugInCemetery, fetchPublicMemorialsInCemetery, getPublicLayoutImageUrl, requestPlotReservation } from '../../services/cemeteryService.js'
import { findSavedWalkwayRoute } from '../../services/graveRouteService.js'
import { buildCemeterySchematic } from '../../services/cemeterySchematic.js'

const statusNames = { available: 'Available', reserved: 'Reserved', occupied: 'Occupied', unavailable: 'Under maintenance' }
const statusColors = { available: '#668f68', reserved: '#c98b33', occupied: '#315e50', unavailable: '#8b9295' }

function IllustrativePlotScene({ plotNumber }) {
  return <div className="relative min-h-[390px] overflow-hidden rounded-2xl bg-[#dce8d6] sm:min-h-[520px]" role="img" aria-label={`Illustrative, non-photographic view for plot ${plotNumber}`}>
    <svg viewBox="0 0 760 560" className="absolute inset-0 size-full" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <linearGradient id="plot-scene-sky" x1="0" x2="0" y1="0" y2="1"><stop stopColor="#dcecf0" /><stop offset="1" stopColor="#f1f0df" /></linearGradient>
        <linearGradient id="plot-scene-ground" x1="0" x2="1" y1="0" y2="1"><stop stopColor="#b9cbaa" /><stop offset="1" stopColor="#829d77" /></linearGradient>
        <filter id="plot-scene-shadow" x="-30%" y="-30%" width="160%" height="180%"><feDropShadow dx="0" dy="7" stdDeviation="7" floodColor="#1b332b" floodOpacity="0.2" /></filter>
      </defs>
      <rect width="760" height="560" fill="url(#plot-scene-sky)" />
      <path d="M0 244Q170 188 340 230T760 210V560H0Z" fill="url(#plot-scene-ground)" />
      <path d="M305 560 365 260h62l80 300Z" fill="#d8d0bd" />
      <path d="m351 560 37-300h18l8 300Z" fill="#c6bea9" opacity=".7" />
      <g fill="#5d795d"><circle cx="80" cy="225" r="82"/><circle cx="178" cy="210" r="57"/><circle cx="662" cy="215" r="91"/><circle cx="565" cy="207" r="52"/></g>
      <g fill="#78916b"><circle cx="45" cy="252" r="51"/><circle cx="701" cy="253" r="58"/><circle cx="241" cy="222" r="36"/><circle cx="520" cy="218" r="34"/></g>
      <g filter="url(#plot-scene-shadow)">
        <path d="M105 320h102l-18 92H88Z" fill="#879d78" stroke="#f5f0df" strokeWidth="7"/><path d="M232 299h100l-8 83H217Z" fill="#97a984" stroke="#f5f0df" strokeWidth="7"/>
        <path d="M446 300h99l19 83h-99Z" fill="#91a680" stroke="#f5f0df" strokeWidth="7"/><path d="M566 323h103l29 94H591Z" fill="#9eae8d" stroke="#f5f0df" strokeWidth="7"/>
        <path d="M135 316q18-32 36 0v32h-36Z" fill="#eee9da" stroke="#b8b3a6" strokeWidth="4"/><path d="M252 294q17-29 34 0v30h-34Z" fill="#e8e5dc" stroke="#b8b3a6" strokeWidth="4"/>
        <path d="M467 295q17-29 34 0v31h-34Z" fill="#e8e5dc" stroke="#b8b3a6" strokeWidth="4"/><path d="M594 318q18-31 36 0v34h-36Z" fill="#eee9da" stroke="#b8b3a6" strokeWidth="4"/>
        <path d="M353 352h105l28 114H338Z" fill="#b7c5a3" stroke="#173b32" strokeWidth="8"/><path d="M378 348q26-48 52 0v49h-52Z" fill="#fffdf4" stroke="#173b32" strokeWidth="6"/>
      </g>
      <path d="M0 467Q170 442 326 468t434-3v95H0Z" fill="#718d69" opacity=".65" />
      <g fill="#e6d6a5"><circle cx="61" cy="438" r="6"/><circle cx="229" cy="450" r="5"/><circle cx="624" cy="450" r="6"/><circle cx="702" cy="427" r="5"/></g>
    </svg>
    <div className="absolute inset-x-4 bottom-4 rounded-xl bg-white/90 p-3 text-sm text-forest shadow-sm"><strong>Plot {plotNumber}</strong><span className="ml-2 text-xs text-stone">Illustration only · not a photograph of this plot</span></div>
  </div>
}

export default function CemeteryInternalMapPage() {
  const { cemeteryId } = useParams()
  const [searchParams] = useSearchParams()
  const location = useLocation()
  const { user } = useAuth()
  const [mapData, setMapData] = useState(null)
  const [backgroundUrl, setBackgroundUrl] = useState(null)
  const [sectionId, setSectionId] = useState('all')
  const [rowId, setRowId] = useState('all')
  const [plotQuery, setPlotQuery] = useState('')
  const [memorialQuery, setMemorialQuery] = useState('')
  const [memorialResults, setMemorialResults] = useState([])
  const [selectedPlotId, setSelectedPlotId] = useState('')
  const [selectedMemorial, setSelectedMemorial] = useState(null)
  const [routeVisible, setRouteVisible] = useState(true)
  const [destinationOpen, setDestinationOpen] = useState(false)
  const [referenceImageFailed, setReferenceImageFailed] = useState(false)
  const [loading, setLoading] = useState(true)
  const [searching, setSearching] = useState(false)
  const [error, setError] = useState('')
  const [plotReservation, setPlotReservation] = useState(null)
  const [reservationFormOpen, setReservationFormOpen] = useState(false)
  const [reservationConsent, setReservationConsent] = useState(false)
  const [reservationNote, setReservationNote] = useState('')
  const [reservationBusy, setReservationBusy] = useState(false)
  const [reservationMessage, setReservationMessage] = useState('')
  const [reservationError, setReservationError] = useState('')

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    fetchPublicCemeteryMap(cemeteryId)
      .then(async (result) => {
        if (!result.cemetery) throw new Error('This cemetery is not published or could not be found.')
        const imageUrl = result.layout?.background_image_path ? await getPublicLayoutImageUrl(result.layout.background_image_path) : null
        if (!cancelled) {
          setMapData(result)
          setBackgroundUrl(imageUrl)
          setError('')
        }
      })
      .catch((loadError) => { if (!cancelled) setError(loadError.message || 'Could not load this cemetery layout.') })
      .finally(() => { if (!cancelled) setLoading(false) })
    return () => { cancelled = true }
  }, [cemeteryId])

  useEffect(() => {
    let cancelled = false
    setPlotReservation(null)
    setReservationError('')
    if (!user || !selectedPlotId) return undefined
    fetchMyPlotReservation(selectedPlotId)
      .then((request) => { if (!cancelled) setPlotReservation(request) })
      .catch((loadError) => { if (!cancelled) setReservationError(loadError.message || 'Could not load your reservation request.') })
    return () => { cancelled = true }
  }, [selectedPlotId, user?.id])

  useEffect(() => {
    const memorialSlug = searchParams.get('memorial')
    if (!memorialSlug || !cemeteryId) return
    let cancelled = false
    fetchPublicMemorialBySlugInCemetery(cemeteryId, memorialSlug)
      .then((record) => {
        if (!record || cancelled) return
        setSelectedMemorial(record)
        setSelectedPlotId(record.plot_id || '')
        setRouteVisible(true)
        setMemorialResults([record])
      })
      .catch((loadError) => { if (!cancelled) setError(loadError.message || 'Could not open this published memorial location.') })
    return () => { cancelled = true }
  }, [cemeteryId, searchParams])

  const { cemetery, sections = [], rows = [], plots = [], features = [] } = mapData ?? {}
  const shownRows = rows.filter((row) => sectionId === 'all' || row.section_id === sectionId)
  const allowedRowIds = new Set(shownRows.filter((row) => rowId === 'all' || row.id === rowId).map((row) => row.id))
  const shownPlots = plots.filter((plot) => allowedRowIds.has(plot.row_id)
    && `${plot.plot_number} ${plot.plot_code ?? ''}`.toLocaleLowerCase().includes(plotQuery.trim().toLocaleLowerCase()))
  const selectedPlot = plots.find((plot) => plot.id === selectedPlotId) ?? null
  const schematic = useMemo(() => buildCemeterySchematic({ sections, rows, plots }), [sections, rows, plots])
  const hasSitePlan = Boolean(backgroundUrl)
  const rowForPlot = selectedPlot ? rows.find((row) => row.id === selectedPlot.row_id) : null
  const sectionForPlot = rowForPlot ? sections.find((section) => section.id === rowForPlot.section_id) : null
  const visibleFeatures = features.filter((feature) => {
    if (feature.feature_type === 'walkway' || feature.feature_type === 'entrance' || feature.feature_type === 'landmark') return true
    if (feature.section_id && sectionId !== 'all' && feature.section_id !== sectionId) return false
    if (feature.row_id && rowId !== 'all' && feature.row_id !== rowId) return false
    return true
  })
  const featureMarkers = visibleFeatures.filter((feature) => feature.feature_type !== 'walkway').map((feature) => ({
    ...feature,
    title: feature.label,
    kind: feature.feature_type,
    hideMarker: feature.feature_type === 'navigation_node' && Boolean(feature.plot_id),
  }))
  const plotMarkers = shownPlots.map((plot) => {
    const storedPosition = plot.map_x != null && plot.map_y != null
    const schematicPosition = !hasSitePlan ? schematic.positionedPlots.get(plot.id) : null
    const position = storedPosition ? { ...schematic.positionedPlots.get(plot.id), position_x: plot.map_x, position_y: plot.map_y } : schematicPosition
    return position ? {
      ...plot, id: plot.id, ...position,
      title: `Plot ${plot.plot_number} · ${statusNames[plot.status] ?? plot.status}${storedPosition ? '' : ' · schematic'}`,
      kind: hasSitePlan ? 'plot' : 'plot_schematic',
      permanentLabel: false,
    } : null
  }).filter(Boolean)
  const visibleRowIds = new Set(shownRows.filter((row) => rowId === 'all' || row.id === rowId).map((row) => row.id))
  const schematicLabels = !hasSitePlan ? schematic.labels.filter((label) => {
    if (label.id.startsWith('schematic-section-')) return sectionId === 'all' || label.id === `schematic-section-${sectionId}`
    if (label.id.startsWith('schematic-row-')) return visibleRowIds.has(label.id.slice('schematic-row-'.length))
    return false
  }) : []
  const mapMarkers = [...featureMarkers, ...schematicLabels, ...plotMarkers]
  const route = selectedPlot ? findSavedWalkwayRoute(features, selectedPlot.id) : null
  const routePoints = routeVisible ? (route ?? []) : []
  const routeLines = visibleFeatures.filter((feature) => feature.feature_type === 'walkway')
  const referenceImage = cemetery?.cover_image_url || backgroundUrl
  const mapCemeteryLink = `/cemeteries/map`

  async function searchMemorial(event) {
    event.preventDefault()
    if (!memorialQuery.trim() || !cemeteryId) return
    setSearching(true)
    setError('')
    try {
      const matches = await fetchPublicMemorialsInCemetery(cemeteryId, memorialQuery)
      setMemorialResults(matches)
    } catch (searchError) { setError(searchError.message || 'Could not search published memorials.') }
    finally { setSearching(false) }
  }

  function chooseMemorial(record) {
    setSelectedMemorial(record)
    setSelectedPlotId(record.plot_id || '')
    setRouteVisible(true)
    const plot = plots.find((item) => item.id === record.plot_id)
    if (plot) {
      const row = rows.find((item) => item.id === plot.row_id)
      setSectionId(row?.section_id ?? 'all')
      setRowId(row?.id ?? 'all')
    }
  }

  function chooseMarker(marker) {
    if (marker.kind === 'plot' || marker.plot_id) {
      setSelectedPlotId(marker.plot_id || marker.id)
      setSelectedMemorial(null)
      setRouteVisible(true)
    }
  }

  function takeMeToSelectedPlot() {
    if (!selectedPlot) return
    setRouteVisible(true)
    setReferenceImageFailed(false)
    setDestinationOpen(true)
  }

  async function submitReservationRequest(event) {
    event.preventDefault()
    if (!user || !selectedPlot || selectedPlot.status !== 'available' || !reservationConsent) return
    setReservationBusy(true)
    setReservationError('')
    setReservationMessage('')
    try {
      const request = await requestPlotReservation(selectedPlot.id, reservationNote)
      setPlotReservation(request)
      setReservationFormOpen(false)
      setReservationConsent(false)
      setReservationNote('')
      setReservationMessage('Request sent. The cemetery administrator will review it; the plot is not reserved until approved.')
    } catch (requestError) {
      setReservationError(requestError.message || 'Could not send the reservation request.')
    } finally {
      setReservationBusy(false)
    }
  }

  return (
    <section className="everrest-map-page page-shell min-h-[70vh] py-10 sm:py-14">
      <div className="mx-auto max-w-7xl">
        <Link to={mapCemeteryLink} className="inline-flex items-center gap-2 text-sm font-semibold text-forest underline"><ArrowLeft size={16} /> All cemetery locations</Link>
        {loading ? <p
  className="everrest-map-loading py-16 text-center text-sm text-stone"
  role="status"
>
  Loading saved cemetery layout…
</p> : error && !mapData ? <p className="mt-6 rounded-xl bg-red-50 p-4 text-sm text-red-800" role="alert">{error}</p> : <>
          <header className="mt-5 flex flex-wrap items-end justify-between gap-4"><div><p className="text-xs font-bold uppercase tracking-[0.2em] text-forest-soft">Explore the grounds</p><h1 className="mt-2 font-display text-4xl text-forest sm:text-5xl">{cemetery?.name}</h1><p className="mt-2 text-sm text-stone">Interactive layout and published plot positions</p></div><Link to={`/cemeteries/${cemetery?.slug}`} className="rounded-full border border-forest/20 px-4 py-2.5 text-sm font-semibold text-forest">Cemetery details</Link></header>
          {error && <p className="mt-5 rounded-xl bg-red-50 p-4 text-sm text-red-800" role="alert">{error}</p>}
          <div className="mt-6 grid gap-5 xl:grid-cols-[minmax(0,1.8fr)_minmax(320px,0.8fr)]">
            <div className="min-w-0 rounded-3xl bg-paper p-3 shadow-sm sm:p-4">
              <div className="mb-3 grid gap-3 sm:grid-cols-2">
                <label className="text-xs font-semibold text-forest">Section
                  <select value={sectionId} onChange={(event) => { setSectionId(event.target.value); setRowId('all') }} className="mt-1 min-h-10 w-full rounded-xl border border-stone-light bg-white px-3 text-sm"><option value="all">All sections</option>{sections.map((section) => <option key={section.id} value={section.id}>{section.name} ({section.code})</option>)}</select>
                </label>
                <label className="text-xs font-semibold text-forest">Row
                  <select value={rowId} onChange={(event) => setRowId(event.target.value)} className="mt-1 min-h-10 w-full rounded-xl border border-stone-light bg-white px-3 text-sm"><option value="all">All rows</option>{shownRows.map((row) => <option key={row.id} value={row.id}>{row.label}</option>)}</select>
                </label>
              </div>
              <div id="cemetery-internal-map"><LeafletMapCanvas kind="internal" backgroundUrl={backgroundUrl} markers={mapMarkers} lines={routeLines} routePoints={routePoints} selectedId={selectedPlotId} onMarkerSelect={chooseMarker} className="h-[440px] sm:h-[620px]" /></div>
              <div className="mt-3 flex flex-wrap gap-x-4 gap-y-2 text-xs text-stone" aria-label="Plot status legend">{Object.entries(statusNames).map(([status, label]) => <span key={status} className="inline-flex items-center gap-1.5"><span className="size-2.5 rounded-full" style={{ backgroundColor: statusColors[status] }} />{label}</span>)}<span className="inline-flex items-center gap-1.5"><span className="size-2.5 rounded-full bg-[#bd8b39]" />Entrance / landmark</span></div>
              {!backgroundUrl && <p className="mt-3 rounded-xl bg-sage-light/60 p-3 text-xs leading-5 text-stone"><strong className="text-forest">Schematic plot view.</strong> Plot markers are arranged from the saved section, row, and plot records so you can visualize the cemetery. This is not a surveyed layout. Saved walkway routes appear only where an administrator has configured them.</p>}
            </div>

            <aside className="space-y-4">
              <form onSubmit={searchMemorial} className="rounded-3xl bg-paper p-5 shadow-sm">
                <h2 className="font-display text-2xl text-forest">Find a grave</h2>
                <p className="mt-1 text-xs leading-5 text-stone">Search only published memorial names or public plot numbers.</p>
                <label className="mt-4 flex min-h-11 items-center gap-2 rounded-xl border border-stone-light px-3"><Search size={16} className="text-stone" /><input value={memorialQuery} onChange={(event) => setMemorialQuery(event.target.value)} placeholder="Name or memorial name" className="w-full text-sm outline-none" aria-label="Search published memorial names" /></label>
                <button disabled={searching || !memorialQuery.trim()} className="mt-3 min-h-10 rounded-full bg-forest px-4 text-sm font-semibold text-paper disabled:opacity-50">{searching ? 'Searching…' : 'Search memorials'}</button>
                {memorialResults.length > 0 && <ul className="mt-3 divide-y divide-stone-light">{memorialResults.map((record) => <li key={record.deceased_record_id} className="py-3"><button type="button" onClick={() => chooseMemorial(record)} className="w-full text-left"><span className="font-semibold text-forest">{record.public_name}</span><span className="mt-1 block text-xs text-stone">{[record.section_name, record.row_label, record.plot_number && `Plot ${record.plot_number}`].filter(Boolean).join(' · ')}</span></button></li>)}</ul>}
                {memorialQuery && !searching && memorialResults.length === 0 && <p className="mt-3 text-xs text-stone">No public memorial names matched that search.</p>}
              </form>

              {selectedPlot ? <article className="rounded-3xl bg-sage-light/60 p-5">
                <p className="text-xs font-bold uppercase tracking-wider text-forest-soft">Selected plot</p>
                <h2 className="mt-2 font-display text-2xl text-forest">{selectedPlot.plot_number}</h2>
                <p className="mt-1 text-sm text-stone">{[sectionForPlot?.name, rowForPlot?.label, statusNames[selectedPlot.status]].filter(Boolean).join(' · ')}</p>
                <button type="button" onClick={takeMeToSelectedPlot} className="mt-4 min-h-10 rounded-full bg-forest px-4 text-sm font-semibold text-paper">Take me to this plot</button>
                {selectedMemorial && <div className="mt-4 rounded-xl bg-paper p-4"><p className="font-semibold text-forest">{selectedMemorial.public_name}</p><Link to={`/memorial/${selectedMemorial.public_slug}`} className="mt-2 inline-flex min-h-9 items-center rounded-full bg-forest px-4 text-xs font-semibold text-paper">View Memorial</Link></div>}
                {route?.length > 1 ? <div className="mt-4"><p className="text-sm font-semibold text-forest">Saved walkway route</p><ol className="mt-2 list-inside list-decimal space-y-1 text-sm text-stone">{route.map((node) => <li key={node.id}>{node.label}</li>)}<li>Plot {selectedPlot.plot_number}</li></ol><p className="mt-2 text-xs leading-5 text-stone">The highlighted route follows the cemetery’s saved paths.</p><button type="button" onClick={() => setRouteVisible((value) => !value)} className="mt-3 text-sm font-semibold text-forest underline">{routeVisible ? 'Hide route' : 'Show route'}</button></div> : <div className="mt-4 rounded-xl bg-paper p-4 text-sm leading-6 text-stone"><p className="font-semibold text-forest">Plot location</p><p>{sectionForPlot?.name ? `Section ${sectionForPlot.name}` : 'Section not specified'}{rowForPlot ? ` · Row ${rowForPlot.label}` : ''} · Plot {selectedPlot.plot_number}</p><p className="mt-2 text-xs">The highlighted plot is still identifiable by its section and row. Walking paths inside this cemetery have not been added.</p></div>}
                {(!hasSitePlan && (selectedPlot.map_x == null || selectedPlot.map_y == null)) ? <p className="mt-3 text-xs text-amber-900">Shown in the schematic for visualization; this is not the plot’s real-world location.</p> : null}
                {reservationMessage && <p className="mt-3 rounded-xl bg-paper p-3 text-sm text-forest" role="status">{reservationMessage}</p>}
                {reservationError && <p className="mt-3 rounded-xl bg-red-50 p-3 text-sm text-red-800" role="alert">{reservationError}</p>}
                {plotReservation?.status === 'pending' && <p className="mt-3 rounded-xl bg-paper p-3 text-sm text-forest" role="status">Your reservation request is awaiting administrator review.</p>}
                {plotReservation?.status === 'approved' && <p className="mt-3 rounded-xl bg-paper p-3 text-sm text-forest" role="status">Your reservation request was approved.</p>}
                {selectedPlot.status === 'available' && !plotReservation?.status?.match(/^(pending|approved)$/) && (user ? <>
                  {!reservationFormOpen ? <button type="button" onClick={() => { setReservationFormOpen(true); setReservationMessage(''); setReservationError('') }} className="mt-4 min-h-10 rounded-full border border-forest/25 px-4 text-sm font-semibold text-forest">Request to reserve this plot</button> : <form onSubmit={submitReservationRequest} className="mt-4 space-y-3 rounded-xl bg-paper p-4">
                    <p className="text-sm font-semibold text-forest">Request this plot</p>
                    <p className="text-xs leading-5 text-stone">Your account name and email will be shared with this cemetery’s administrators so they can respond. This sends a request only; it does not reserve the plot or take payment.</p>
                    <label className="block text-xs leading-5 text-stone"><input type="checkbox" required checked={reservationConsent} onChange={(event) => setReservationConsent(event.target.checked)} className="mr-2 accent-[#173b32]" />I agree to share my account name and email for this request.</label>
                    <label className="block text-xs font-semibold text-forest">Note (optional)<textarea value={reservationNote} onChange={(event) => setReservationNote(event.target.value)} maxLength={500} rows={3} className="mt-1 w-full rounded-xl border border-stone-light p-3 text-sm font-normal" placeholder="Add a short message for the cemetery" /></label>
                    <div className="flex flex-wrap gap-2"><button type="submit" disabled={reservationBusy || !reservationConsent} className="min-h-9 rounded-full bg-forest px-4 text-xs font-semibold text-paper disabled:opacity-50">{reservationBusy ? 'Sending…' : 'Send request'}</button><button type="button" onClick={() => setReservationFormOpen(false)} className="min-h-9 rounded-full border border-stone-light px-4 text-xs font-semibold text-stone">Cancel</button></div>
                  </form>}
                </> : <Link to="/login" state={{ from: { pathname: location.pathname } }} className="mt-4 inline-flex min-h-10 items-center rounded-full border border-forest/25 px-4 text-sm font-semibold text-forest">Sign in to request this plot</Link>)}
              </article> : <article className="rounded-3xl bg-sage-light/60 p-5"><h2 className="font-display text-xl text-forest">Choose a plot</h2><p className="mt-1 text-sm text-stone">Select a colored plot marker or search by plot number to see its section and row.</p></article>}

              <article className="rounded-3xl bg-paper p-5 shadow-sm"><h2 className="font-display text-xl text-forest">Plots in this view ({shownPlots.length})</h2><label className="mt-3 flex min-h-10 items-center gap-2 rounded-xl border border-stone-light px-3"><Search size={15} className="text-stone" /><input value={plotQuery} onChange={(event) => setPlotQuery(event.target.value)} placeholder="Search plot number" aria-label="Search plot number" className="w-full text-sm outline-none" /></label><ul className="mt-2 max-h-64 divide-y divide-stone-light overflow-auto">{shownPlots.slice(0, 100).map((plot) => { const row = rows.find((item) => item.id === plot.row_id); return <li key={plot.id}><button type="button" onClick={() => { setSelectedPlotId(plot.id); setSelectedMemorial(null); setRouteVisible(true); document.getElementById('cemetery-internal-map')?.scrollIntoView({ behavior: 'smooth', block: 'center' }) }} className="flex w-full items-center justify-between gap-2 py-2.5 text-left text-sm"><span className="font-semibold text-forest">{plot.plot_number}</span><span className="text-xs text-stone">{row?.label} · {statusNames[plot.status] ?? plot.status}</span></button></li>})}</ul>{shownPlots.length > 100 && <p className="mt-2 text-xs text-stone">Showing the first 100 matching plot records. Refine the search to narrow results.</p>}</article>
              <Link to="/find" className="inline-flex items-center gap-2 px-2 text-sm font-semibold text-forest underline"><LocateFixed size={16} /> Search all public memorials</Link>
            </aside>
          </div>
          {destinationOpen && selectedPlot && <div className="fixed inset-0 z-[1000] overflow-y-auto bg-ivory p-3 sm:p-6" role="dialog" aria-modal="true" aria-labelledby="destination-view-heading">
            <div className="mx-auto max-w-7xl">
              <header className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-paper p-4 shadow-sm sm:p-5">
                <div><p className="text-xs font-bold uppercase tracking-[0.18em] text-forest-soft">Plot destination</p><h2 id="destination-view-heading" className="mt-1 font-display text-2xl text-forest sm:text-3xl">{selectedPlot.plot_number}</h2><p className="mt-1 text-sm text-stone">{[cemetery?.name, sectionForPlot?.name, rowForPlot?.label].filter(Boolean).join(' · ')}</p></div>
                <button type="button" onClick={() => setDestinationOpen(false)} className="min-h-10 rounded-full border border-forest/20 px-5 text-sm font-semibold text-forest">Back to plots</button>
              </header>
              <div className="grid gap-4 lg:grid-cols-2">
                <section className="rounded-3xl bg-paper p-3 shadow-sm sm:p-4" aria-label="Map route to the plot">
                  <h3 className="mb-3 font-display text-xl text-forest">{route?.length > 1 ? `Route from ${route[0].label} to plot` : 'Entrance to plot map'}</h3>
                  <LeafletMapCanvas kind="internal" backgroundUrl={backgroundUrl} markers={mapMarkers} lines={routeLines} routePoints={route ?? []} selectedId={selectedPlotId} onMarkerSelect={chooseMarker} className="h-[390px] sm:h-[520px]" />
                  {route?.length > 1 ? <p className="mt-3 rounded-xl bg-sage-light/70 p-3 text-sm leading-6 text-forest">The highlighted line follows the cemetery’s saved walkway from its entrance to this plot.</p> : <p className="mt-3 rounded-xl bg-amber-50 p-3 text-sm leading-6 text-amber-950">This plot is highlighted, but the walking path from the entrance has not been mapped yet. The map will show the route once the cemetery’s actual entrance and paths are connected.</p>}
                </section>
                <section className="rounded-3xl bg-paper p-3 shadow-sm sm:p-4" aria-label="Cemetery visual preview">
                  <h3 className="mb-3 font-display text-xl text-forest">View the grounds</h3>
                  {referenceImage && !referenceImageFailed ? <div className="relative min-h-[390px] overflow-hidden rounded-2xl bg-sage-light sm:min-h-[520px]">
                    <img src={referenceImage} alt={`General view of ${cemetery?.name} grounds; this is not a plot-specific photograph.`} onError={() => setReferenceImageFailed(true)} className="absolute inset-0 size-full object-cover" />
                    <span className="absolute inset-x-3 bottom-3 rounded-xl bg-white/90 p-3 text-xs leading-5 text-stone">Cemetery reference image. It shows the grounds generally, not a verified close-up of plot {selectedPlot.plot_number}.</span>
                  </div> : <IllustrativePlotScene plotNumber={selectedPlot.plot_number} />}
                  <p className="mt-3 text-xs leading-5 text-stone">{referenceImage && !referenceImageFailed ? 'For an exact view of this plot, the cemetery administrator must provide a plot-specific photograph.' : 'This is an illustration to help visualize the setting. It is not a photograph or a verified view of the actual plot.'}</p>
                </section>
              </div>
            </div>
          </div>}
        </>}
      </div>
    </section>
  )
}
