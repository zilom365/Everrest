import { useEffect, useMemo, useState } from 'react'
import { AdminHeader, AdminMessage, ConfirmButton, EmptyState, FormField, Pagination, SelectField, TextAreaField } from '../../components/admin/AdminPrimitives.jsx'
import { listAdminCemeteries, listAdminRows, listAdminSections, saveRow } from '../../services/adminCemeteryService.js'

const PAGE_SIZE = 15
const blankForm = { section_id: '', label: '', code: '', description: '', sort_order: 0, is_active: true }

export default function AdminRowsPage() {
  const [cemeteries, setCemeteries] = useState([])
  const [sections, setSections] = useState([])
  const [rows, setRows] = useState([])
  const [form, setForm] = useState(blankForm)
  const [editingId, setEditingId] = useState('')
  const [formOpen, setFormOpen] = useState(false)
  const [cemeteryFilter, setCemeteryFilter] = useState('all')
  const [sectionFilter, setSectionFilter] = useState('all')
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
      const [cemeteryData, sectionData, rowData] = await Promise.all([listAdminCemeteries(), listAdminSections(), listAdminRows()])
      setCemeteries(cemeteryData); setSections(sectionData); setRows(rowData); setError('')
    } catch (loadError) { setError(loadError.message || 'Could not load rows.') }
    finally { setLoading(false) }
  }
  useEffect(() => { void refresh() }, [])

  const sectionsInCemetery = sections.filter((section) => cemeteryFilter === 'all' || section.cemetery_id === cemeteryFilter)
  const filtered = useMemo(() => rows.filter((row) => {
    const section = sections.find((item) => item.id === row.section_id)
    const cemetery = cemeteries.find((item) => item.id === section?.cemetery_id)
    return (cemeteryFilter === 'all' || cemetery?.id === cemeteryFilter)
      && (sectionFilter === 'all' || row.section_id === sectionFilter)
      && (statusFilter === 'all' || (statusFilter === 'active' ? row.is_active : !row.is_active))
      && `${row.label} ${row.code} ${row.description ?? ''} ${section?.name ?? ''} ${cemetery?.name ?? ''}`.toLowerCase().includes(query.toLowerCase())
  }), [rows, sections, cemeteries, cemeteryFilter, sectionFilter, statusFilter, query])
  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const visible = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)

  function startNew() { setEditingId(''); setForm({ ...blankForm, section_id: sectionFilter !== 'all' ? sectionFilter : '' }); setFormOpen(true) }
  function startEdit(row) { setEditingId(row.id); setForm({ ...row }); setFormOpen(true) }

  async function submit(event) {
    event.preventDefault(); setBusy(true); setError(''); setNotice('')
    try {
      await saveRow({ ...form, label: form.label.trim(), code: form.code.trim(), description: form.description?.trim() || null, sort_order: Number(form.sort_order) || 0 }, editingId || undefined)
      setNotice(editingId ? 'Row updated.' : 'Row created.'); setFormOpen(false); setEditingId(''); setForm(blankForm); await refresh()
    } catch (saveError) { setError(saveError.message || 'Could not save this row. Check for a duplicate code within the section.') }
    finally { setBusy(false) }
  }

  async function toggleArchive(row) {
    setBusy(true); setError(''); setNotice('')
    try { await saveRow({ is_active: !row.is_active }, row.id); setNotice(row.is_active ? 'Row archived; its plots remain stored.' : 'Row restored.'); await refresh() }
    catch (saveError) { setError(saveError.message || 'Could not update this row.') }
    finally { setBusy(false) }
  }

  return (
    <section className="page-shell py-12 sm:py-16">
      <AdminHeader title="Rows" description="Rows belong to one section. Row codes are unique within that section." action={<button type="button" onClick={() => formOpen ? setFormOpen(false) : startNew()} className="min-h-11 rounded-full bg-forest px-5 py-2.5 text-sm font-semibold text-paper">{formOpen && !editingId ? 'Close form' : 'Add row'}</button>} />
      <AdminMessage error={error} notice={notice} />
      {formOpen && <form onSubmit={submit} className="mt-7 grid gap-4 rounded-3xl bg-paper p-6 shadow-sm sm:grid-cols-2 sm:p-8">
        <h2 className="font-display text-2xl text-forest sm:col-span-2">{editingId ? 'Edit row' : 'Create row'}</h2>
        <SelectField id="row-cemetery-context" label="Cemetery filter" value={sections.find((section) => section.id === form.section_id)?.cemetery_id ?? ''} onChange={(e) => { const first = sections.find((section) => section.cemetery_id === e.target.value); setForm((current) => ({ ...current, section_id: first?.id ?? '' })) }}><option value="">Choose a cemetery</option>{cemeteries.filter((item) => item.status !== 'archived').map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</SelectField>
        <SelectField id="row-section" label="Section" required value={form.section_id} onChange={(e) => setForm((current) => ({ ...current, section_id: e.target.value }))}><option value="">Choose a section</option>{sections.filter((section) => section.is_active && (cemeteryFilter === 'all' || section.cemetery_id === cemeteryFilter || section.cemetery_id === (sections.find((s) => s.id === form.section_id)?.cemetery_id))).map((section) => <option key={section.id} value={section.id}>{section.name} ({section.code})</option>)}</SelectField>
        <FormField id="row-label" label="Row name / number" required maxLength={40} value={form.label} onChange={(e) => setForm((current) => ({ ...current, label: e.target.value }))} placeholder="Row 01" />
        <FormField id="row-code" label="Row code" required maxLength={40} value={form.code} onChange={(e) => setForm((current) => ({ ...current, code: e.target.value }))} placeholder="01" />
        <FormField id="row-sort" label="Display order" type="number" min={0} max={100000} value={form.sort_order} onChange={(e) => setForm((current) => ({ ...current, sort_order: e.target.value }))} />
        <TextAreaField id="row-description" label="Description" maxLength={2000} className="sm:col-span-2" value={form.description ?? ''} onChange={(e) => setForm((current) => ({ ...current, description: e.target.value }))} />
        {editingId && <label className="flex items-center gap-3 text-sm text-stone sm:col-span-2"><input type="checkbox" checked={Boolean(form.is_active)} onChange={(e) => setForm((current) => ({ ...current, is_active: e.target.checked }))} />Active</label>}
        <div className="flex gap-3 sm:col-span-2"><button disabled={busy} className="min-h-11 rounded-full bg-forest px-5 text-sm font-semibold text-paper disabled:opacity-50">{busy ? 'Saving…' : 'Save row'}</button><button type="button" onClick={() => setFormOpen(false)} className="rounded-full border border-stone-light px-5 text-sm font-semibold text-stone">Cancel</button></div>
      </form>}
      <div className="mt-8 grid gap-3 rounded-2xl bg-paper p-4 shadow-sm sm:grid-cols-4">
        <input aria-label="Search rows" placeholder="Search row, code, section" value={query} onChange={(e) => { setQuery(e.target.value); setPage(1) }} className="min-h-11 rounded-xl border border-stone-light px-3 text-sm" />
        <SelectField id="row-filter-cemetery" label="Cemetery" value={cemeteryFilter} onChange={(e) => { setCemeteryFilter(e.target.value); setSectionFilter('all'); setPage(1) }} className="text-xs"><option value="all">All cemeteries</option>{cemeteries.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</SelectField>
        <SelectField id="row-filter-section" label="Section" value={sectionFilter} onChange={(e) => { setSectionFilter(e.target.value); setPage(1) }} className="text-xs"><option value="all">All sections</option>{sectionsInCemetery.map((item) => <option key={item.id} value={item.id}>{item.name} ({item.code})</option>)}</SelectField>
        <SelectField id="row-filter-status" label="Status" value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value); setPage(1) }} className="text-xs"><option value="active">Active</option><option value="archived">Archived</option><option value="all">All</option></SelectField>
      </div>
      {loading ? <p className="py-12 text-center text-stone" role="status">Loading rows…</p> : visible.length ? <div className="mt-5 overflow-x-auto rounded-2xl bg-paper shadow-sm"><table className="w-full min-w-[780px] text-left text-sm"><thead className="border-b border-stone-light text-xs uppercase tracking-wide text-stone"><tr><th className="p-4">Row</th><th className="p-4">Code</th><th className="p-4">Section</th><th className="p-4">Cemetery</th><th className="p-4">Order</th><th className="p-4">Status</th><th className="p-4">Actions</th></tr></thead><tbody>{visible.map((row) => { const section = sections.find((item) => item.id === row.section_id); const cemetery = cemeteries.find((item) => item.id === section?.cemetery_id); return <tr key={row.id} className="border-b border-stone-light last:border-0"><td className="p-4 font-semibold text-forest">{row.label}</td><td className="p-4">{row.code}</td><td className="p-4">{section?.name ?? 'Unknown'}</td><td className="p-4">{cemetery?.name ?? 'Unknown'}</td><td className="p-4">{row.sort_order}</td><td className="p-4">{row.is_active ? 'Active' : 'Archived'}</td><td className="p-4"><div className="flex gap-3"><button type="button" onClick={() => startEdit(row)} className="font-semibold text-forest underline">Edit</button><ConfirmButton message={`${row.is_active ? 'Archive' : 'Restore'} ${row.label}? Its plots will be retained.`} onConfirm={() => toggleArchive(row)} className="font-semibold text-stone underline">{row.is_active ? 'Archive' : 'Restore'}</ConfirmButton></div></td></tr>})}</tbody></table></div> : <div className="mt-5"><EmptyState>No rows match these filters. Create rows inside an active section.</EmptyState></div>}
      <Pagination page={page} pageCount={pageCount} onPageChange={setPage} />
    </section>
  )
}
