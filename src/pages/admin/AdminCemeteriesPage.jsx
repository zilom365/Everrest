import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import CemeteryEditor, { emptyCemetery } from '../../components/admin/CemeteryEditor.jsx'
import { AdminHeader, AdminMessage, ConfirmButton, EmptyState, Pagination, SelectField } from '../../components/admin/AdminPrimitives.jsx'
import { archiveCemetery, listAdminCemeteries, saveCemetery } from '../../services/adminCemeteryService.js'

const PAGE_SIZE = 10

export default function AdminCemeteriesPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const [items, setItems] = useState([])
  const [editing, setEditing] = useState(null)
  const [formOpen, setFormOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [location, setLocation] = useState('')
  const [status, setStatus] = useState('all')
  const [page, setPage] = useState(1)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  async function refresh() {
    setLoading(true)
    try { setItems(await listAdminCemeteries()); setError('') }
    catch (loadError) { setError(loadError.message || 'Could not load cemeteries.') }
    finally { setLoading(false) }
  }
  useEffect(() => { void refresh() }, [])

  useEffect(() => {
    const editId = searchParams.get('edit')
    const cemetery = items.find((item) => item.id === editId)
    if (!cemetery) return
    setEditing(cemetery)
    setFormOpen(true)
    setSearchParams({}, { replace: true })
  }, [items, searchParams, setSearchParams])

  const filtered = useMemo(() => items.filter((cemetery) => {
    const locationText = [cemetery.city, cemetery.region, cemetery.country_name, cemetery.country_code].filter(Boolean).join(' ').toLowerCase()
    return cemetery.name.toLowerCase().includes(query.toLowerCase())
      && locationText.includes(location.toLowerCase())
      && (status === 'all' || cemetery.status === status)
  }), [items, query, location, status])
  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const visible = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)

  async function handleSave(values) {
    setBusy(true); setError(''); setNotice('')
    try {
      await saveCemetery(values, editing?.id)
      setNotice(editing ? 'Cemetery updated.' : 'Cemetery created.')
      setFormOpen(false); setEditing(null); await refresh()
    } catch (saveError) { setError(saveError.message || 'Could not save this cemetery.') }
    finally { setBusy(false) }
  }

  async function handleArchive(id) {
    setBusy(true); setError(''); setNotice('')
    try { await archiveCemetery(id); setNotice('Cemetery archived. Its records remain safely stored.'); await refresh() }
    catch (archiveError) { setError(archiveError.message || 'Could not archive this cemetery.') }
    finally { setBusy(false) }
  }

  return (
    <section className="page-shell py-12 sm:py-16">
      <AdminHeader title="Cemeteries" description="Search and manage public or draft cemetery records." action={<button type="button" onClick={() => { setEditing(null); setFormOpen((value) => !value) }} className="min-h-11 rounded-full bg-forest px-5 py-2.5 text-sm font-semibold text-paper">{formOpen && !editing ? 'Close form' : 'Add cemetery'}</button>} />
      <AdminMessage error={error} notice={notice} />
      {formOpen && <div className="mt-7"><CemeteryEditor cemetery={editing} busy={busy} onCancel={() => { setFormOpen(false); setEditing(null) }} onSave={handleSave} /></div>}
      <div className="mt-8 grid gap-3 rounded-2xl bg-paper p-4 shadow-sm sm:grid-cols-3">
        <input aria-label="Search cemeteries by name" placeholder="Search by cemetery name" value={query} onChange={(event) => { setQuery(event.target.value); setPage(1) }} className="min-h-11 rounded-xl border border-stone-light bg-white px-3 text-sm" />
        <input aria-label="Filter by location" placeholder="Filter city, region, or country" value={location} onChange={(event) => { setLocation(event.target.value); setPage(1) }} className="min-h-11 rounded-xl border border-stone-light bg-white px-3 text-sm" />
        <SelectField id="cem-filter-status" label="Status" value={status} onChange={(event) => { setStatus(event.target.value); setPage(1) }} className="text-xs">
          <option value="all">All statuses</option><option value="draft">Draft</option><option value="published">Published</option><option value="archived">Archived</option>
        </SelectField>
      </div>
      {loading ? <p className="py-12 text-center text-stone" role="status">Loading cemeteries…</p> : visible.length === 0 ? <div className="mt-5"><EmptyState>No cemeteries match these filters. Add one to begin the hierarchy.</EmptyState></div> : (
        <div className="mt-5 grid gap-4 md:grid-cols-2">
          {visible.map((cemetery) => <article key={cemetery.id} className="overflow-hidden rounded-3xl bg-paper shadow-sm">
            {cemetery.cover_image_url && <img src={cemetery.cover_image_url} alt="" loading="lazy" className="h-44 w-full object-cover" />}
            <div className="p-6"><div className="flex items-start justify-between gap-3"><h2 className="font-display text-2xl text-forest"><Link to={`/admin/cemeteries/${cemetery.id}`} className="hover:underline">{cemetery.name}</Link></h2><span className="rounded-full bg-sage-light px-3 py-1 text-xs font-semibold capitalize text-forest">{cemetery.status}</span></div>
              <p className="mt-2 text-sm text-stone">{[cemetery.city, cemetery.region, cemetery.country_name || cemetery.country_code].filter(Boolean).join(', ') || 'Location not entered'}</p>
              {cemetery.description && <p className="mt-3 line-clamp-3 text-sm leading-6 text-stone">{cemetery.description}</p>}
              <div className="mt-5 flex flex-wrap gap-3"><Link to={`/admin/cemeteries/${cemetery.id}`} className="text-sm font-semibold text-forest underline underline-offset-4">View details</Link><button type="button" onClick={() => { setEditing(cemetery); setFormOpen(true); window.scrollTo({ top: 0, behavior: 'smooth' }) }} className="text-sm font-semibold text-forest underline underline-offset-4">Edit</button>{cemetery.status !== 'archived' && <ConfirmButton message={`Archive “${cemetery.name}”? Its sections and plots will remain stored.`} onConfirm={() => handleArchive(cemetery.id)} className="text-sm font-semibold text-stone underline underline-offset-4">Archive</ConfirmButton>}</div>
            </div>
          </article>)}
        </div>
      )}
      <Pagination page={page} pageCount={pageCount} onPageChange={setPage} />
    </section>
  )
}
