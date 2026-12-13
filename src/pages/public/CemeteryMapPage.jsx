import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, LocateFixed, MapPin, Navigation, Search } from 'lucide-react'
import LeafletMapCanvas from '../../components/maps/LeafletMapCanvas.jsx'
import { fetchPublicMapLayouts, fetchPublishedCemeteriesForMap } from '../../services/cemeteryService.js'

function addressFor(cemetery) {
  return [cemetery.street_address, cemetery.city, cemetery.region, cemetery.postal_code, cemetery.country_name || cemetery.country_code].filter(Boolean).join(', ')
}

function hasCoordinates(latitude, longitude) {
  return latitude !== null && latitude !== undefined && latitude !== ''
    && longitude !== null && longitude !== undefined && longitude !== ''
    && Number.isFinite(Number(latitude)) && Number.isFinite(Number(longitude))
}

function directionUrl(destination, origin, mode) {
  const params = new URLSearchParams({ api: '1', destination, travelmode: mode })
  if (origin) params.set('origin', `${origin.latitude},${origin.longitude}`)
  return `https://www.google.com/maps/dir/?${params.toString()}`
}

export default function CemeteryMapPage() {
  const [cemeteries, setCemeteries] = useState([])
  const [entrances, setEntrances] = useState(new Map())
  const [selectedId, setSelectedId] = useState('')
  const [query, setQuery] = useState('')
  const [travelMode, setTravelMode] = useState('walking')
  const [currentLocation, setCurrentLocation] = useState(null)
  const [locationError, setLocationError] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let cancelled = false
    Promise.all([fetchPublishedCemeteriesForMap(), fetchPublicMapLayouts()])
      .then(([locations, mapLayouts]) => {
        if (cancelled) return
        setCemeteries(locations)
        setEntrances(new Map(mapLayouts.map((item) => [item.cemetery_id, item])))
        setError('')
      })
      .catch((loadError) => { if (!cancelled) setError(loadError.message || 'Could not load the published cemetery map.') })
      .finally(() => { if (!cancelled) setLoading(false) })
    return () => { cancelled = true }
  }, [])

  const filtered = useMemo(() => cemeteries.filter((item) =>
    [item.name, item.city, item.region, item.country_name, item.country_code]
      .some((value) => value?.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()))), [cemeteries, query])
  const markers = useMemo(() => [
    ...filtered.filter((item) => hasCoordinates(item.latitude, item.longitude))
      .map((cemetery) => ({
        ...cemetery,
        id: cemetery.id,
        kind: 'cemetery',
        latitude: Number(cemetery.latitude),
        longitude: Number(cemetery.longitude),
        title: cemetery.name,
        address: cemetery.street_address,
      })),
    ...(currentLocation ? [{ id: 'current-location', kind: 'current', latitude: currentLocation.latitude, longitude: currentLocation.longitude, title: 'Your current location' }] : []),
  ], [filtered, currentLocation])
  const selected = cemeteries.find((item) => item.id === selectedId) ?? null
  const selectedEntrance = selected ? entrances.get(selected.id) : null
  const destinationLatitude = selectedEntrance?.entrance_latitude ?? selected?.latitude
  const destinationLongitude = selectedEntrance?.entrance_longitude ?? selected?.longitude
  const hasDestination = hasCoordinates(destinationLatitude, destinationLongitude)
  const mapCenter = selected && hasCoordinates(selected.latitude, selected.longitude)
    ? [Number(selected.latitude), Number(selected.longitude)]
    : currentLocation ? [currentLocation.latitude, currentLocation.longitude] : null

  function useLocation() {
    setLocationError('')
    if (!navigator.geolocation) {
      setLocationError('This browser does not support location access. You can still open directions and enter a starting point there.')
      return
    }
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setCurrentLocation({ latitude: coords.latitude, longitude: coords.longitude })
        setLocationError('')
      },
      (geoError) => setLocationError(geoError.code === 1
        ? 'Location permission was not granted. You can enter your starting point in Google Maps.'
        : 'Your location could not be read. You can enter your starting point in Google Maps.'),
      { enableHighAccuracy: false, timeout: 12000, maximumAge: 60000 },
    )
  }

  return (
    <section className="page-shell min-h-[70vh] py-10 sm:py-14">
      <header className="mx-auto max-w-6xl">
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-forest-soft">Explore published locations</p>
        <h1 className="mt-3 font-display text-4xl text-forest sm:text-5xl">Cemetery map</h1>
        <p className="mt-3 max-w-2xl text-sm leading-6 text-stone">Published cemeteries with saved geographic coordinates appear on the map. A marker is never added for an unconfigured location.</p>
      </header>
      {error && <p role="alert" className="mx-auto mt-5 max-w-6xl rounded-xl bg-red-50 p-4 text-sm text-red-800">{error}</p>}
      <div className="mx-auto mt-7 grid max-w-6xl gap-5 lg:grid-cols-[minmax(0,1.7fr)_minmax(300px,0.8fr)]">
        <div className="min-w-0 overflow-hidden rounded-3xl bg-paper p-3 shadow-sm sm:p-4">
          <div className="mb-3 flex flex-wrap items-center gap-3">
            <label className="flex min-h-11 min-w-[240px] flex-1 items-center gap-2 rounded-xl border border-stone-light bg-white px-3">
              <Search size={17} className="text-stone" />
              <input aria-label="Search cemetery name or location" className="w-full bg-transparent text-sm outline-none" placeholder="Search cemetery or location" value={query} onChange={(event) => setQuery(event.target.value)} />
            </label>
            <button type="button" onClick={useLocation} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-forest/20 px-4 text-sm font-semibold text-forest hover:bg-sage-light"><LocateFixed size={17} />Use My Current Location</button>
          </div>
          {locationError && <p role="status" className="mb-3 rounded-xl bg-sage-light p-3 text-sm text-forest">{locationError}</p>}
          {loading ? <div
  className="everrest-map-loading h-[520px] text-sm text-stone"
  role="status"
>
  Loading published cemeteries…
</div> : <LeafletMapCanvas kind="geographic" markers={markers} selectedId={selectedId} center={mapCenter} fitMarkers onMarkerSelect={(item) => item.kind !== 'current' && setSelectedId(item.id)} className="h-[420px] sm:h-[560px]" />}
          <div className="mt-3 flex flex-wrap justify-between gap-2 text-xs text-stone"><span>Map tiles © OpenStreetMap contributors</span><a href="https://www.openstreetmap.org/fixthemap" target="_blank" rel="noreferrer" className="underline underline-offset-2">Report a map issue</a></div>
        </div>
        <aside className="space-y-4">
          {selected ? <article className="rounded-3xl bg-paper p-6 shadow-sm">
            <div className="flex items-start gap-3"><span className="grid size-10 shrink-0 place-items-center rounded-full bg-sage-light text-forest"><MapPin size={18} /></span><div><h2 className="font-display text-2xl text-forest">{selected.name}</h2><p className="mt-1 text-sm leading-6 text-stone">{addressFor(selected) || 'Address not entered'}</p></div></div>
            {selected.description && <p className="mt-4 line-clamp-4 text-sm leading-6 text-stone">{selected.description}</p>}
            <div className="mt-5 flex flex-wrap gap-3"><Link to={`/cemeteries/${selected.slug}`} className="inline-flex min-h-10 items-center gap-2 rounded-full bg-forest px-4 text-sm font-semibold text-paper">View Cemetery <ArrowRight size={15} /></Link><Link to={`/cemeteries/${selected.id}/map`} className="inline-flex min-h-10 items-center rounded-full border border-forest/20 px-4 text-sm font-semibold text-forest">Explore grounds</Link></div>
            {hasDestination ? <div className="mt-5 border-t border-stone-light pt-4"><div className="flex items-center gap-2 text-sm font-semibold text-forest"><Navigation size={16} />Directions to {selectedEntrance?.entrance_label || 'cemetery'}</div><div className="mt-3 flex gap-2" role="group" aria-label="Travel mode"><button type="button" aria-pressed={travelMode === 'walking'} onClick={() => setTravelMode('walking')} className={`rounded-full px-4 py-2 text-xs font-semibold ${travelMode === 'walking' ? 'bg-sage-light text-forest' : 'border border-stone-light text-stone'}`}>Walking</button><button type="button" aria-pressed={travelMode === 'driving'} onClick={() => setTravelMode('driving')} className={`rounded-full px-4 py-2 text-xs font-semibold ${travelMode === 'driving' ? 'bg-sage-light text-forest' : 'border border-stone-light text-stone'}`}>Driving</button></div><a href={directionUrl(`${destinationLatitude},${destinationLongitude}`, currentLocation, travelMode)} target="_blank" rel="noreferrer" className="mt-3 inline-flex min-h-10 items-center rounded-full bg-forest px-4 text-sm font-semibold text-paper">Get Directions</a><p className="mt-2 text-xs leading-5 text-stone">Google Maps opens without an API key. If location access is off, enter your starting point there.</p></div> : <p className="mt-5 rounded-xl bg-sage-light/70 p-3 text-sm text-stone">Location not configured. An administrator must enter real cemetery or entrance coordinates before directions are available.</p>}
          </article> : <div className="rounded-3xl bg-sage-light/60 p-6"><h2 className="font-display text-2xl text-forest">Choose a cemetery</h2><p className="mt-2 text-sm leading-6 text-stone">Select a marker or a result below to view public information and directions.</p></div>}
          <article className="rounded-3xl bg-paper p-5 shadow-sm">
            <h2 className="font-display text-xl text-forest">Published cemeteries ({filtered.length})</h2>
            <ul className="mt-3 max-h-[360px] divide-y divide-stone-light overflow-auto">{filtered.map((cemetery) => {
              const configuredCoordinates = hasCoordinates(cemetery.latitude, cemetery.longitude)
              return <li key={cemetery.id} className="py-3"><button type="button" onClick={() => setSelectedId(cemetery.id)} className="w-full text-left"><span className="font-semibold text-forest">{cemetery.name}</span><span className="mt-1 block text-xs text-stone">{[cemetery.city, cemetery.region, cemetery.country_name || cemetery.country_code].filter(Boolean).join(', ') || 'Location not entered'}</span>{!configuredCoordinates && <span className="mt-1 block text-xs text-amber-800">Map location not configured</span>}</button></li>
            })}</ul>
            {!loading && !filtered.length && <p className="mt-3 text-sm text-stone">No published cemeteries match that search.</p>}
          </article>
        </aside>
      </div>
    </section>
  )
}
