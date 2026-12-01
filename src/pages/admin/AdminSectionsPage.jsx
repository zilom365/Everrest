import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { AdminHeader, AdminMessage, ConfirmButton, EmptyState, FormField, Pagination, SelectField, TextAreaField } from '../../components/admin/AdminPrimitives.jsx'
import { listAdminCemeteries, listAdminSections, saveSection } from '../../services/adminCemeteryService.js'

const PAGE_SIZE = 12
const blankForm = { cemetery_id: '', name: '', code: '', description: '', sort_order: 0, is_active: true }

export default function AdminSectionsPage() {
  const [searchParams] = useSearchParams()
  const [cemeteries, setCemeteries] = useState([])
  const [sections, setSections] = useState([])
  const [form, setForm] = useState(blankForm)
  const [editingId, setEditingId] = useState('')
  const [formOpen, setFormOpen] = useState(false)
  const [cemeteryFilter, setCemeteryFilter] = useState(searchParams.get('cemetery') ?? 'all')
  const [statusFilter, setStatusFilter] = useState('active')
  const [query, setQuery] = useState('')
  const [page, setPage] = useState(1)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  async function refresh() {
    setLoading(true)
    try {
      const [cemeteryData, sectionData] = await Promise.all([listAdminCemeteries(), listAdminSections()])
      setCemeteries(cemeteryData); setSections(sectionData); setError('')
    } catch (loadError) { setError(loadError.message || 'Could not load sections.') }
    finally { setLoading(false) }
  }
  useEffect(() => { void refresh() }, [])

  const filtered = useMemo(() => sections.filter((section) => {
    const cemeteryName = cemeteries.find((cemetery) => cemetery.id === section.cemetery_id)?.name ?? ''
    return (cemeteryFilter === 'all' || section.cemetery_id === cemeteryFilter)
      && (statusFilter === 'all' || (statusFilter === 'active' ? section.is_active : !section.is_active))
      && `${section.name} ${section.code} ${section.description ?? ''} ${cemeteryName}`.toLowerCase().includes(query.toLowerCase())
  }), [sections, cemeteries, cemeteryFilter, statusFilter, query])
  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const visible = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)

  function startNew() {
    const requestedCemetery = searchParams.get('cemetery')
    setEditingId(''); setForm({ ...blankForm, cemetery_id: requestedCemetery || cemeteryFilter !== 'all' ? requestedCemetery || cemeteryFilter : '' }); setFormOpen(true)
  }
  function startEdit(section) { setEditingId(section.id); setForm({ ...section }); setFormOpen(true) }

  async function submit(event) {
    event.preventDefault(); setBusy(true); setError(''); setNotice('')
    try {
      await saveSection({ ...form, name: form.name.trim(), code: form.code.trim(), description: form.description?.trim() || null, sort_order: Number(form.sort_order) || 0 }, editingId || undefined)
      setNotice(editingId ? 'Section updated.' : 'Section created.'); setFormOpen(false); setEditingId(''); setForm(blankForm); await refresh()
    } catch (saveError) { setError(saveError.message || 'Could not save this section.') }
    finally { setBusy(false) }
  }

  async function toggleArchive(section) {
    setBusy(true); setError(''); setNotice('')
    try { await saveSection({ is_active: !section.is_active }, section.id); setNotice(section.is_active ? 'Section archived; its rows and plots remain stored.' : 'Section restored.'); await refresh() }
    catch (saveError) { setError(saveError.message || 'Could not update this section.') }
    finally { setBusy(false) }
  }

  return (
    <section className="page-shell py-12 sm:py-16">
      <AdminHeader title="Sections" description="Every section belongs to one cemetery. Section codes must be unique within that cemetery." action={<button type="button" onClick={() => formOpen ? setFormOpen(false) : startNew()} className="min-h-11 rounded-full bg-forest px-5 py-2.5 text-sm font-semibold text-paper">{formOpen && !editingId ? 'Close form' : 'Add section'}</button>} />
      <AdminMessage error={error} notice={notice} />
      {formOpen && <form onSubmit={submit} className="mt-7 grid gap-4 rounded-3xl bg-paper p-6 shadow-sm sm:grid-cols-2 sm:p-8">
        <h2 className="font-display text-2xl text-forest sm:col-span-2">{editingId ? 'Edit section' : 'Create section'}</h2>
        <SelectField id="section-cemetery" label="Cemetery" required value={form.cemetery_id} onChange={(e) => setForm((current) => ({ ...current, cemetery_id: e.target.value }))}><option value="">Choose a cemetery</option>{cemeteries.filter((item) => item.status !== 'archived').map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</SelectField>
        <FormField id="section-name" label="Section name" required maxLength={120} value={form.name} onChange={(e) => setForm((current) => ({ ...current, name: e.target.value }))} placeholder="Section A" />
        <FormField id="section-code" label="Section code" required maxLength={40} value={form.code} onChange={(e) => setForm((current) => ({ ...current, code: e.target.value }))} placeholder="A" />
        <FormField id="section-sort" label="Display order" type="number" min={0} max={100000} value={form.sort_order} onChange={(e) => setForm((current) => ({ ...current, sort_order: e.target.value }))} />
        <TextAreaField id="section-description" label="Description" maxLength={2000} className="sm:col-span-2" value={form.description ?? ''} onChange={(e) => setForm((current) => ({ ...current, description: e.target.value }))} />
        {editingId && <label className="flex items-center gap-3 text-sm text-stone sm:col-span-2"><input type="checkbox" checked={Boolean(form.is_active)} onChange={(e) => setForm((current) => ({ ...current, is_active: e.target.checked }))} />Active and visible in published cemetery views</label>}
        <div className="flex gap-3 sm:col-span-2"><button disabled={busy} className="min-h-11 rounded-full bg-forest px-5 text-sm font-semibold text-paper disabled:opacity-50">{busy ? 'Saving…' : 'Save section'}</button><button type="button" onClick={() => setFormOpen(false)} className="rounded-full border border-stone-light px-5 text-sm font-semibold text-stone">Cancel</button></div>
      </form>}
      <div className="mt-8 grid gap-3 rounded-2xl bg-paper p-4 shadow-sm sm:grid-cols-3">
        <input aria-label="Search sections" placeholder="Search name, code, or cemetery" value={query} onChange={(e) => { setQuery(e.target.value); setPage(1) }} className="min-h-11 rounded-xl border border-stone-light px-3 text-sm" />
        <SelectField id="section-filter-cemetery" label="Cemetery" value={cemeteryFilter} onChange={(e) => { setCemeteryFilter(e.target.value); setPage(1) }} className="text-xs"><option value="all">All cemeteries</option>{cemeteries.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</SelectField>
        <SelectField id="section-filter-status" label="Status" value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value); setPage(1) }} className="text-xs"><option value="active">Active</option><option value="archived">Archived</option><option value="all">All</option></SelectField>
      </div>
      {loading ? <p className="py-12 text-center text-stone" role="status">Loading sections…</p> : visible.length ? <div className="mt-5 overflow-x-auto rounded-2xl bg-paper shadow-sm"><table className="w-full min-w-[720px] text-left text-sm"><thead className="border-b border-stone-light text-xs uppercase tracking-wide text-stone"><tr><th className="p-4">Section</th><th className="p-4">Code</th><th className="p-4">Cemetery</th><th className="p-4">Order</th><th className="p-4">Status</th><th className="p-4">Actions</th></tr></thead><tbody>{visible.map((section) => <tr key={section.id} className="border-b border-stone-light last:border-0"><td className="p-4 font-semibold text-forest">{section.name}</td><td className="p-4">{section.code}</td><td className="p-4">{cemeteries.find((item) => item.id === section.cemetery_id)?.name ?? 'Unknown cemetery'}</td><td className="p-4">{section.sort_order}</td><td className="p-4">{section.is_active ? 'Active' : 'Archived'}</td><td className="p-4"><div className="flex gap-3"><button type="button" onClick={() => startEdit(section)} className="font-semibold text-forest underline">Edit</button><ConfirmButton message={`${section.is_active ? 'Archive' : 'Restore'} ${section.name}? Child rows and plots are retained.`} onConfirm={() => toggleArchive(section)} className="font-semibold text-stone underline">{section.is_active ? 'Archive' : 'Restore'}</ConfirmButton></div></td></tr>)}</tbody></table></div> : <div className="mt-5"><EmptyState>No sections match these filters. Create a section after adding a cemetery.</EmptyState></div>}
      <Pagination page={page} pageCount={pageCount} onPageChange={setPage} />
    </section>
  )
}
