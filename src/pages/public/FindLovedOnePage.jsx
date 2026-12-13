import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { ArrowLeft, MapPin, Search } from 'lucide-react'
import CemeterySearchForm from '../../components/forms/CemeterySearchForm.jsx'
import { fetchCemeteries } from '../../services/cemeteryService.js'
import { fetchPublishedMemorialRecords, fetchPublicMemorialProfilePhotos } from '../../services/memorialService.js'

const PAGE_SIZE = 12

export default function FindLovedOnePage() {
  const [searchParams] = useSearchParams()
  const query = searchParams.get('q')?.trim() ?? ''
  const [memorials, setMemorials] = useState([])
  const [cemeteries, setCemeteries] = useState([])
  const [photos, setPhotos] = useState({})
  const [cemeteryFilter, setCemeteryFilter] = useState('all')
  const [sectionFilter, setSectionFilter] = useState('all')
  const [page, setPage] = useState(1)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!query) { setMemorials([]); setCemeteries([]); setPhotos({}); setError(''); return undefined }
    let cancelled = false
    setLoading(true); setError(''); setPage(1)
    Promise.all([
      fetchPublishedMemorialRecords({ searchTerm: query, limit: 100 }),
      fetchCemeteries({ limit: 250 }),
    ]).then(async ([records, locations]) => {
      const profilePhotos = await fetchPublicMemorialProfilePhotos(records.map((record) => record.deceased_record_id))
      if (cancelled) return
      setMemorials(records); setCemeteries(locations); setPhotos(profilePhotos); setCemeteryFilter('all'); setSectionFilter('all')
    }).catch((searchError) => { if (!cancelled) setError(searchError.message || 'Could not search the public directory.') })
      .finally(() => { if (!cancelled) setLoading(false) })
    return () => { cancelled = true }
  }, [query])

  const sections = useMemo(() => [...new Set(memorials.filter((item) => cemeteryFilter === 'all' || item.cemetery_id === cemeteryFilter).map((item) => item.section_name).filter(Boolean))].sort(), [memorials, cemeteryFilter])
  const filteredMemorials = useMemo(() => memorials.filter((item) => (cemeteryFilter === 'all' || item.cemetery_id === cemeteryFilter) && (sectionFilter === 'all' || item.section_name === sectionFilter)), [memorials, cemeteryFilter, sectionFilter])
  const pageCount = Math.max(1, Math.ceil(filteredMemorials.length / PAGE_SIZE))
  const visibleMemorials = filteredMemorials.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)
  const matchingCemeteries = cemeteries.filter((cemetery) => [cemetery.name, cemetery.city, cemetery.region, cemetery.country_code].some((value) => value?.toLocaleLowerCase().includes(query.toLocaleLowerCase())))

  return (
    <section className="everrest-search-page page-shell min-h-[65vh] py-14 sm:py-20">
      <div className="mx-auto max-w-5xl">
        <div className="mx-auto max-w-2xl rounded-[28px] bg-paper p-7 shadow-[0_20px_70px_-45px_rgba(16,44,37,0.35)] sm:p-10">
          <div className="mb-6 grid size-12 place-items-center rounded-full bg-sage-light text-forest"><Search size={20} /></div>
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-forest-soft">Find a loved one</p>
          <h1 className="mt-3 font-display text-4xl tracking-[-0.04em] text-forest sm:text-5xl">A thoughtful place to begin.</h1>
          <p className="mt-4 max-w-lg text-base leading-7 text-stone">Search published memorials by a person’s name, cemetery, section, row, or public plot number.</p>
          <div className="mt-8"><CemeterySearchForm /></div>
        </div>

        {query && <section className="mx-auto mt-8 max-w-5xl" aria-live="polite">
          <h2 className="font-display text-2xl text-forest">Search results for “{query}”</h2>
          {loading && (
  <p
    className="everrest-search-loading mt-5 rounded-2xl bg-paper p-5 text-sm text-stone"
    role="status"
  >
    Searching published records…
  </p>
)}
          {error && <div className="mt-5 rounded-2xl bg-paper p-5"><p className="text-sm text-red-800" role="alert">{error}</p><p className="mt-2 text-xs leading-5 text-stone">The database may be temporarily unavailable. Check the Supabase connection and try again.</p></div>}
          {!loading && !error && <div className="mt-5 grid gap-3 md:grid-cols-2"><label className="text-xs font-semibold text-forest">Filter by cemetery<select value={cemeteryFilter} onChange={(event) => { setCemeteryFilter(event.target.value); setSectionFilter('all'); setPage(1) }} className="mt-1 min-h-11 w-full rounded-xl border border-stone-light bg-white px-3 text-sm font-normal"><option value="all">All cemeteries</option>{[...new Map(memorials.filter((item) => item.cemetery_id).map((item) => [item.cemetery_id, { id: item.cemetery_id, name: item.cemetery_name }])).values()].map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label><label className="text-xs font-semibold text-forest">Filter by section<select value={sectionFilter} onChange={(event) => { setSectionFilter(event.target.value); setPage(1) }} className="mt-1 min-h-11 w-full rounded-xl border border-stone-light bg-white px-3 text-sm font-normal"><option value="all">All sections</option>{sections.map((item) => <option key={item} value={item}>{item}</option>)}</select></label></div>}

          {!loading && !error && visibleMemorials.length === 0 && matchingCemeteries.length === 0 && <p className="mt-5 rounded-2xl bg-paper p-5 text-sm text-stone">No published memorials or cemeteries matched this search. Private and unpublished records are never included.</p>}
          {!loading && !error && filteredMemorials.length > 0 && <><h3 className="mt-8 font-display text-xl text-forest">Memorials ({filteredMemorials.length})</h3><div className="mt-4 grid gap-4 md:grid-cols-2">{visibleMemorials.map((record) => {
            const photo = photos[record.deceased_record_id]
            const dateLabel = record.date_of_birth || record.date_of_death ? `${record.date_of_birth || '—'} – ${record.date_of_death || '—'}` : `${record.birth_year ?? '—'} – ${record.death_year ?? '—'}`
            const location = [record.cemetery_name, record.section_name, record.row_label && `Row ${record.row_label}`, record.plot_number && `Plot ${record.plot_number}`].filter(Boolean).join(' · ')
            return <article key={record.deceased_record_id} className="flex gap-4 rounded-2xl bg-paper p-4 shadow-sm sm:p-5">{photo?.signedUrl ? <img src={photo.signedUrl} alt={photo.alt_text || `Portrait of ${record.public_name}`} loading="lazy" className="size-24 shrink-0 rounded-xl object-cover sm:size-28" /> : <div className="grid size-24 shrink-0 place-items-center rounded-xl bg-sage-light text-forest sm:size-28"><span className="font-display text-2xl">{record.public_name?.slice(0, 1) || 'E'}</span></div>}<div className="min-w-0"><p className="text-xs font-semibold uppercase tracking-wide text-forest-soft">Memorial</p><h4 className="mt-1 font-display text-2xl text-forest">{record.public_name}</h4><p className="mt-1 text-xs text-stone">{dateLabel}</p>{location && <p className="mt-2 flex items-start gap-1.5 text-xs leading-5 text-stone"><MapPin size={14} className="mt-0.5 shrink-0" />{location}</p>}{record.short_biography && <p className="mt-2 line-clamp-2 text-sm leading-5 text-stone">{record.short_biography}</p>}<div className="mt-4 flex flex-wrap gap-4"><Link to={`/memorial/${record.public_slug}`} className="text-sm font-semibold text-forest underline decoration-sage underline-offset-4">View memorial</Link>{record.cemetery_id && record.plot_id && <Link to={`/cemeteries/${record.cemetery_id}/map?memorial=${encodeURIComponent(record.public_slug)}`} className="text-sm font-semibold text-forest underline decoration-sage underline-offset-4">Locate grave</Link>}</div></div></article>
          })}</div>{pageCount > 1 && <div className="mt-5 flex items-center justify-between text-sm text-stone"><span>Page {page} of {pageCount}</span><div className="flex gap-2"><button type="button" disabled={page <= 1} onClick={() => setPage(page - 1)} className="rounded-full border border-stone-light px-4 py-2 disabled:opacity-40">Previous</button><button type="button" disabled={page >= pageCount} onClick={() => setPage(page + 1)} className="rounded-full border border-stone-light px-4 py-2 disabled:opacity-40">Next</button></div></div>}</>}

          {!loading && matchingCemeteries.length > 0 && <><h3 className="mt-8 font-display text-xl text-forest">Cemeteries</h3><div className="mt-4 grid gap-4 md:grid-cols-2">{matchingCemeteries.map((cemetery) => <article key={cemetery.id} className="rounded-2xl bg-paper p-5 shadow-sm"><h4 className="font-display text-xl text-forest"><Link to={`/cemeteries/${cemetery.slug}`} className="hover:underline">{cemetery.name}</Link></h4><p className="mt-1 text-sm text-stone">{[cemetery.city, cemetery.region, cemetery.country_name || cemetery.country_code].filter(Boolean).join(', ')}</p>{cemetery.description && <p className="mt-3 text-sm leading-6 text-stone">{cemetery.description}</p>}<div className="mt-4 flex flex-wrap gap-4"><Link to={`/cemeteries/${cemetery.slug}`} className="text-sm font-semibold text-forest underline">View cemetery</Link><Link to={`/cemeteries/${cemetery.id}/map`} className="text-sm font-semibold text-forest underline">Explore map</Link></div></article>)}</div></>}
        </section>}
        <Link to="/" className="mt-10 inline-flex items-center gap-2 text-sm font-semibold text-forest hover:text-forest-soft"><ArrowLeft size={16} /> Back to EverRest</Link>
      </div>
    </section>
  )
}
