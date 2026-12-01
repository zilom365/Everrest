import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { AdminHeader, AdminMessage, EmptyState, Pagination, SelectField } from '../../components/admin/AdminPrimitives.jsx'
import { getAdminMemorialHierarchy, listAdminDeceasedRecords } from '../../services/adminMemorialService.js'

const PAGE_SIZE = 12

export default function AdminMemorialsPage() {
  const [records, setRecords] = useState([])
  const [hierarchy, setHierarchy] = useState({ cemeteries: [], sections: [], rows: [], plots: [] })
  const [query, setQuery] = useState('')
  const [cemeteryFilter, setCemeteryFilter] = useState('all')
  const [sectionFilter, setSectionFilter] = useState('all')
  const [rowFilter, setRowFilter] = useState('all')
  const [page, setPage] = useState(1)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    Promise.all([listAdminDeceasedRecords(), getAdminMemorialHierarchy()])
      .then(([items, levels]) => { if (active) { setRecords(items); setHierarchy(levels) } })
      .catch((loadError) => { if (active) setError(loadError.message || 'Could not load deceased records.') })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [])

  const context = useMemo(() => {
    const rowById = new Map(hierarchy.rows.map((item) => [item.id, item]))
    const sectionById = new Map(hierarchy.sections.map((item) => [item.id, item]))
    const plotById = new Map(hierarchy.plots.map((item) => [item.id, item]))
    const cemeteryById = new Map(hierarchy.cemeteries.map((item) => [item.id, item]))
    return { rowById, sectionById, plotById, cemeteryById }
  }, [hierarchy])

  const filtered = useMemo(() => records.filter((record) => {
    const plot = context.plotById.get(record.plot_id)
    const row = context.rowById.get(plot?.row_id)
    const section = context.sectionById.get(row?.section_id)
    const text = [record.public_name, record.public_slug, plot?.plot_number, row?.label, section?.name, section?.code, context.cemeteryById.get(section?.cemetery_id)?.name].filter(Boolean).join(' ').toLocaleLowerCase()
    return (cemeteryFilter === 'all' || section?.cemetery_id === cemeteryFilter)
      && (sectionFilter === 'all' || section?.id === sectionFilter)
      && (rowFilter === 'all' || row?.id === rowFilter)
      && (!query.trim() || text.includes(query.trim().toLocaleLowerCase()))
  }), [records, context, query, cemeteryFilter, sectionFilter, rowFilter])
  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const visible = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)
  const sectionOptions = hierarchy.sections.filter((item) => cemeteryFilter === 'all' || item.cemetery_id === cemeteryFilter)
  const rowOptions = hierarchy.rows.filter((item) => (sectionFilter === 'all' || item.section_id === sectionFilter)
    && sectionOptions.some((section) => section.id === item.section_id))

  function setFilter(setter, value) { setter(value); setPage(1) }

  return <section className="page-shell py-12 sm:py-16">
    <AdminHeader title="Deceased records" description="Manage memorial profiles, burial assignments, photographs, Memory Journeys, and family suggestions." action={<Link to="/admin/memorials/new" className="rounded-full bg-forest px-5 py-3 text-sm font-semibold text-paper">Register deceased person</Link>} />
    <AdminMessage error={error} />
    <div className="mt-7 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      <input aria-label="Search deceased records" placeholder="Search name or plot number" value={query} onChange={(event) => { setQuery(event.target.value); setPage(1) }} className="min-h-11 rounded-xl border border-stone-light bg-white px-3 text-sm" />
      <SelectField id="memorial-cemetery-filter" label="Cemetery" value={cemeteryFilter} onChange={(event) => { setFilter(setCemeteryFilter, event.target.value); setSectionFilter('all'); setRowFilter('all') }}><option value="all">All cemeteries</option>{hierarchy.cemeteries.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</SelectField>
      <SelectField id="memorial-section-filter" label="Section" value={sectionFilter} onChange={(event) => { setFilter(setSectionFilter, event.target.value); setRowFilter('all') }}><option value="all">All sections</option>{sectionOptions.map((item) => <option key={item.id} value={item.id}>{item.name} ({item.code})</option>)}</SelectField>
      <SelectField id="memorial-row-filter" label="Row" value={rowFilter} onChange={(event) => setFilter(setRowFilter, event.target.value)}><option value="all">All rows</option>{rowOptions.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}</SelectField>
    </div>
    {loading ? <p className="py-12 text-center text-sm text-stone" role="status">Loading deceased records…</p> : visible.length ? <div className="mt-6 overflow-x-auto rounded-2xl bg-paper shadow-sm"><table className="w-full min-w-[760px] text-left text-sm"><thead className="border-b border-stone-light text-xs uppercase tracking-wide text-stone"><tr><th className="p-4">Memorial</th><th className="p-4">Burial location</th><th className="p-4">Publication</th><th className="p-4">Actions</th></tr></thead><tbody>{visible.map((record) => {
      const plot = context.plotById.get(record.plot_id); const row = context.rowById.get(plot?.row_id); const section = context.sectionById.get(row?.section_id); const cemetery = context.cemeteryById.get(section?.cemetery_id)
      return <tr key={record.id} className="border-b border-stone-light last:border-0"><td className="p-4"><strong className="text-forest">{record.public_name || 'Name not entered'}</strong><span className="mt-1 block text-xs text-stone">{record.public_slug}</span></td><td className="p-4 text-stone">{[cemetery?.name, section?.name, row?.label, plot?.plot_number].filter(Boolean).join(' · ') || 'Location unavailable'}</td><td className="p-4"><span className="rounded-full bg-sage-light px-3 py-1 text-xs text-forest">{record.archived_at ? 'Archived' : record.status}</span></td><td className="p-4"><Link to={`/admin/memorials/${record.id}`} className="font-semibold text-forest underline">Open record</Link></td></tr>
    })}</tbody></table></div> : <div className="mt-6"><EmptyState>{records.length ? 'No records match these filters.' : 'No deceased records have been registered yet. Add a person to connect a memorial page to an existing burial plot.'}</EmptyState></div>}
    <Pagination page={page} pageCount={pageCount} onPageChange={setPage} />
  </section>
}
