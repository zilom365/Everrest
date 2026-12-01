import { useEffect, useMemo, useState } from 'react'
import { AdminHeader, AdminMessage, ConfirmButton, EmptyState, FormField, Pagination, SelectField, TextAreaField } from '../../components/admin/AdminPrimitives.jsx'
import { archivePlot, assignDeceasedRecord, createPlotsForRow, listAdminCemeteries, listAdminPlotOccupancy, listAdminPlots, listAdminRows, listAdminSections, listAssignableDeceasedRecords, listPlotReservationRequests, restorePlot, reviewPlotReservation, savePlot } from '../../services/adminCemeteryService.js'

const PAGE_SIZE = 15
const statusLabels = { available: 'Available', reserved: 'Reserved', occupied: 'Occupied', unavailable: 'Under maintenance' }

export default function AdminPlotsPage() {
  const [cemeteries, setCemeteries] = useState([])
  const [sections, setSections] = useState([])
  const [rows, setRows] = useState([])
  const [plots, setPlots] = useState([])
  const [plotOccupancy, setPlotOccupancy] = useState([])
  const [records, setRecords] = useState([])
  const [reservationRequests, setReservationRequests] = useState([])
  const [cemeteryFilter, setCemeteryFilter] = useState('all')
  const [sectionFilter, setSectionFilter] = useState('all')
  const [rowFilter, setRowFilter] = useState('all')
  const [statusFilter, setStatusFilter] = useState('all')
  const [archiveFilter, setArchiveFilter] = useState('active')
  const [query, setQuery] = useState('')
  const [page, setPage] = useState(1)
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState(null)
  const [plotForm, setPlotForm] = useState({ row_id: '', plot_codes: '', capacity: 1, plot_number: '', plot_code: '', status: 'available', map_x: '', map_y: '', notes: '' })
  const [recordId, setRecordId] = useState('')
  const [targetPlotId, setTargetPlotId] = useState('')
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  async function refresh() {
    setLoading(true)
    try {
      const [cemeteryData, sectionData, rowData, plotData, occupancyData, deceasedData, requestData] = await Promise.all([
        listAdminCemeteries(), listAdminSections(), listAdminRows(), listAdminPlots(), listAdminPlotOccupancy(), listAssignableDeceasedRecords(), listPlotReservationRequests(),
      ])
      setCemeteries(cemeteryData); setSections(sectionData); setRows(rowData); setPlots(plotData); setPlotOccupancy(occupancyData); setRecords(deceasedData); setReservationRequests(requestData); setError('')
    } catch (loadError) { setError(loadError.message || 'Could not load plots.') }
    finally { setLoading(false) }
  }
  useEffect(() => { void refresh() }, [])

  const sectionOptions = sections.filter((section) => cemeteryFilter === 'all' || section.cemetery_id === cemeteryFilter)
  const rowOptions = rows.filter((row) => (sectionFilter === 'all' || row.section_id === sectionFilter)
    && (cemeteryFilter === 'all' || sections.some((section) => section.id === row.section_id && section.cemetery_id === cemeteryFilter)))
  const occupancy = useMemo(() => new Map(plotOccupancy.map((item) => [item.plot_id, Number(item.current_occupancy)])), [plotOccupancy])

  const filtered = useMemo(() => plots.filter((plot) => {
    const row = rows.find((item) => item.id === plot.row_id)
    const section = sections.find((item) => item.id === row?.section_id)
    const cemetery = cemeteries.find((item) => item.id === section?.cemetery_id)
    const currentOccupancy = occupancy.get(plot.id) ?? 0
    return (archiveFilter === 'all' || (archiveFilter === 'active' ? plot.archived_at == null : plot.archived_at != null))
      && (cemeteryFilter === 'all' || cemetery?.id === cemeteryFilter)
      && (sectionFilter === 'all' || section?.id === sectionFilter)
      && (rowFilter === 'all' || row?.id === rowFilter)
      && (statusFilter === 'all' || plot.status === statusFilter)
      && `${plot.plot_number} ${plot.plot_code} ${row?.label ?? ''} ${section?.name ?? ''} ${cemetery?.name ?? ''}`.toLowerCase().includes(query.toLowerCase())
      && currentOccupancy >= 0
  }), [plots, rows, sections, cemeteries, occupancy, cemeteryFilter, sectionFilter, rowFilter, statusFilter, archiveFilter, query])
  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const visible = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)

  function startCreate() {
    setEditing(null)
    setPlotForm({ row_id: rowFilter !== 'all' ? rowFilter : '', plot_codes: '', capacity: 1, plot_number: '', plot_code: '', status: 'available', map_x: '', map_y: '', notes: '' })
    setFormOpen(true)
  }
  function startEdit(plot) {
    setEditing(plot)
    setPlotForm({ ...plot, plot_number: plot.plot_number, plot_code: plot.plot_code, map_x: plot.map_x ?? '', map_y: plot.map_y ?? '', notes: plot.notes ?? '' })
    setFormOpen(true)
  }

  async function submitPlot(event) {
    event.preventDefault(); setBusy(true); setError(''); setNotice('')
    try {
      if (editing) {
        await savePlot({
          plot_number: plotForm.plot_number.trim(),
          plot_code: plotForm.plot_code.trim(),
          status: plotForm.status,
          capacity: Number(plotForm.capacity),
          map_x: plotForm.map_x === '' ? null : Number(plotForm.map_x),
          map_y: plotForm.map_y === '' ? null : Number(plotForm.map_y),
          notes: plotForm.notes.trim() || null,
        }, editing.id)
        setNotice('Plot updated. Occupancy and status are validated in the database.')
      } else {
        const codes = plotForm.plot_codes.split(/[\n,]/).map((value) => value.trim()).filter(Boolean)
        if (!codes.length) throw new Error('Enter at least one plot number/code, one per line or comma-separated.')
        if (new Set(codes.map((value) => value.toLowerCase())).size !== codes.length) throw new Error('The batch contains duplicate plot codes.')
        await createPlotsForRow(plotForm.row_id, codes, Number(plotForm.capacity))
        setNotice(`${codes.length} plot${codes.length === 1 ? '' : 's'} created.`)
      }
      setFormOpen(false); setEditing(null); await refresh()
    } catch (saveError) { setError(saveError.message || 'Could not save these plots. Check unique codes, status, and capacity.') }
    finally { setBusy(false) }
  }

  async function handleArchive(plot) {
    setBusy(true); setError(''); setNotice('')
    try { await archivePlot(plot.id); setNotice('Plot archived.'); await refresh() }
    catch (archiveError) { setError(archiveError.message || 'This plot could not be archived. It may contain a deceased record.') }
    finally { setBusy(false) }
  }

  async function handleRestore(plot) {
    setBusy(true); setError(''); setNotice('')
    try { await restorePlot(plot.id); setNotice('Plot restored.'); await refresh() }
    catch (restoreError) { setError(restoreError.message || 'Could not restore this plot.') }
    finally { setBusy(false) }
  }

  async function handleAssign(event) {
    event.preventDefault(); setBusy(true); setError(''); setNotice('')
    try {
      await assignDeceasedRecord(recordId, targetPlotId)
      setNotice('Deceased record assigned. Plot occupancy and status were updated automatically.')
      setRecordId(''); setTargetPlotId(''); await refresh()
    } catch (assignError) { setError(assignError.message || 'Could not assign this record. The plot may be full, reserved, or under maintenance.') }
    finally { setBusy(false) }
  }

  async function handleReservationReview(request, decision) {
    setBusy(true); setError(''); setNotice('')
    try {
      await reviewPlotReservation(request.id, decision)
      setNotice(decision === 'approve' ? 'Reservation approved. The plot is now marked reserved.' : 'Reservation request declined. The plot remains available.')
      await refresh()
    } catch (reviewError) { setError(reviewError.message || 'Could not review this plot reservation.') }
    finally { setBusy(false) }
  }

  const assignablePlots = plots.filter((plot) => {
    const row = rows.find((item) => item.id === plot.row_id)
    const section = sections.find((item) => item.id === row?.section_id)
    const cemetery = cemeteries.find((item) => item.id === section?.cemetery_id)
    const count = occupancy.get(plot.id) ?? 0
    return plot.archived_at == null
      && row?.is_active
      && section?.is_active
      && cemetery?.status !== 'archived'
      && (plot.status === 'available' || plot.status === 'occupied')
      && count < plot.capacity
  })

  return (
    <section className="page-shell py-12 sm:py-16">
      <AdminHeader title="Burial plots" description="Create plots individually or in batches, track occupancy, and assign existing deceased records without exposing private details." action={<button type="button" onClick={() => formOpen ? setFormOpen(false) : startCreate()} className="min-h-11 rounded-full bg-forest px-5 py-2.5 text-sm font-semibold text-paper">{formOpen && !editing ? 'Close form' : 'Add plots'}</button>} />
      <AdminMessage error={error} notice={notice} />
      <section className="mt-7 rounded-3xl bg-paper p-6 shadow-sm" aria-labelledby="plot-reservation-heading">
        <h2 id="plot-reservation-heading" className="font-display text-2xl text-forest">Plot reservation requests ({reservationRequests.length})</h2>
        <p className="mt-1 text-sm text-stone">Review a visitor’s request. Approval marks the plot reserved; declining leaves it available. This is not a payment or burial confirmation.</p>
        {reservationRequests.length ? <ul className="mt-4 divide-y divide-stone-light">{reservationRequests.map((request) => {
          const plot = plots.find((item) => item.id === request.plot_id)
          const row = rows.find((item) => item.id === plot?.row_id)
          const section = sections.find((item) => item.id === row?.section_id)
          const cemetery = cemeteries.find((item) => item.id === section?.cemetery_id)
          return <li key={request.id} className="flex flex-wrap items-center justify-between gap-4 py-4">
            <div className="min-w-[240px] flex-1">
              <p className="font-semibold text-forest">{request.requester_name} · {request.requester_email}</p>
              <p className="mt-1 text-sm text-stone">{[cemetery?.name, section?.name, row?.label, plot?.plot_number].filter(Boolean).join(' · ')} · requested {new Date(request.created_at).toLocaleDateString()}</p>
              {request.note && <p className="mt-2 text-sm text-stone">{request.note}</p>}
            </div>
            <div className="flex gap-3"><ConfirmButton disabled={busy} message={`Approve the request and mark ${plot?.plot_number ?? 'this plot'} reserved?`} onConfirm={() => handleReservationReview(request, 'approve')} className="rounded-full bg-forest px-4 py-2 text-sm font-semibold text-paper disabled:opacity-50">Approve & reserve</ConfirmButton><ConfirmButton disabled={busy} message={`Decline the reservation request for ${plot?.plot_number ?? 'this plot'}?`} onConfirm={() => handleReservationReview(request, 'reject')} className="rounded-full border border-stone-light px-4 py-2 text-sm font-semibold text-stone disabled:opacity-50">Decline</ConfirmButton></div>
          </li>
        })}</ul> : <p className="mt-3 text-sm text-stone">No plot reservation requests yet.</p>}
      </section>
      {formOpen && <form onSubmit={submitPlot} className="mt-7 grid gap-4 rounded-3xl bg-paper p-6 shadow-sm sm:grid-cols-2 sm:p-8">
        <h2 className="font-display text-2xl text-forest sm:col-span-2">{editing ? `Edit plot ${editing.plot_number}` : 'Create plots'}</h2>
        {!editing ? <>
          <SelectField id="plot-row" label="Row" required value={plotForm.row_id} onChange={(e) => setPlotForm((current) => ({ ...current, row_id: e.target.value }))}><option value="">Choose a row</option>{rows.filter((row) => row.is_active && sections.some((section) => section.id === row.section_id && section.is_active) && cemeteries.some((cemetery) => cemetery.id === sections.find((section) => section.id === row.section_id)?.cemetery_id && cemetery.status !== 'archived')).map((row) => { const section = sections.find((item) => item.id === row.section_id); const cemetery = cemeteries.find((item) => item.id === section?.cemetery_id); return <option key={row.id} value={row.id}>{cemetery?.name} · {section?.name} · {row.label}</option> })}</SelectField>
          <FormField id="plot-capacity-batch" label="Capacity for each plot" type="number" min={1} max={20} required value={plotForm.capacity} onChange={(e) => setPlotForm((current) => ({ ...current, capacity: e.target.value }))} />
          <TextAreaField id="plot-batch-codes" label="Plot numbers / codes (one per line or comma-separated)" required maxLength={20000} className="sm:col-span-2" value={plotForm.plot_codes} onChange={(e) => setPlotForm((current) => ({ ...current, plot_codes: e.target.value }))} placeholder={'A01-001\nA01-002\nA01-003'} />
          <p className="text-xs leading-5 text-stone sm:col-span-2">The code becomes both the plot number and code for each newly created plot. Database constraints prevent duplicates within the row.</p>
        </> : <>
          <FormField id="plot-number" label="Plot number" required maxLength={40} value={plotForm.plot_number} onChange={(e) => setPlotForm((current) => ({ ...current, plot_number: e.target.value }))} />
          <FormField id="plot-code" label="Plot code" required maxLength={40} value={plotForm.plot_code} onChange={(e) => setPlotForm((current) => ({ ...current, plot_code: e.target.value }))} />
          <SelectField id="plot-status" label="Status" value={plotForm.status} onChange={(e) => setPlotForm((current) => ({ ...current, status: e.target.value }))}><option value="available">Available</option><option value="reserved">Reserved</option><option value="occupied">Occupied</option><option value="unavailable">Under maintenance</option></SelectField>
          <FormField id="plot-capacity" label="Maximum capacity" type="number" min={1} max={20} required value={plotForm.capacity} onChange={(e) => setPlotForm((current) => ({ ...current, capacity: e.target.value }))} />
          <FormField id="plot-map-x" label="Grid X (0–1, optional)" type="number" min={0} max={1} step="any" value={plotForm.map_x} onChange={(e) => setPlotForm((current) => ({ ...current, map_x: e.target.value }))} />
          <FormField id="plot-map-y" label="Grid Y (0–1, optional)" type="number" min={0} max={1} step="any" value={plotForm.map_y} onChange={(e) => setPlotForm((current) => ({ ...current, map_y: e.target.value }))} />
          <TextAreaField id="plot-notes" label="Administrator notes" maxLength={2000} className="sm:col-span-2" value={plotForm.notes ?? ''} onChange={(e) => setPlotForm((current) => ({ ...current, notes: e.target.value }))} />
        </>}
        <div className="flex gap-3 sm:col-span-2"><button disabled={busy || (!editing && !plotForm.row_id)} className="min-h-11 rounded-full bg-forest px-5 text-sm font-semibold text-paper disabled:opacity-50">{busy ? 'Saving…' : editing ? 'Save plot' : 'Create plots'}</button><button type="button" onClick={() => setFormOpen(false)} className="rounded-full border border-stone-light px-5 text-sm font-semibold text-stone">Cancel</button></div>
      </form>}

      <form onSubmit={handleAssign} className="mt-7 grid gap-4 rounded-3xl bg-sage-light/70 p-6 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
        <div className="sm:col-span-3"><h2 className="font-display text-2xl text-forest">Assign an existing deceased record</h2><p className="mt-1 text-sm text-stone">The database checks plot capacity and status. Only public name, memorial slug, and record status are listed here.</p></div>
        <SelectField id="assign-record" label="Deceased record" required value={recordId} onChange={(e) => setRecordId(e.target.value)}><option value="">Choose a record</option>{records.map((record) => <option key={record.id} value={record.id}>{record.public_name || 'Unpublished record'} · {record.public_slug} · {record.status}</option>)}</SelectField>
        <SelectField id="assign-plot" label="Destination plot" required value={targetPlotId} onChange={(e) => setTargetPlotId(e.target.value)}><option value="">Choose an available plot</option>{assignablePlots.map((plot) => { const row = rows.find((item) => item.id === plot.row_id); const section = sections.find((item) => item.id === row?.section_id); const cemetery = cemeteries.find((item) => item.id === section?.cemetery_id); return <option key={plot.id} value={plot.id}>{cemetery?.name} · {section?.name} · {row?.label} · {plot.plot_number} ({occupancy.get(plot.id) ?? 0}/{plot.capacity})</option> })}</SelectField>
        <button disabled={busy || !recordId || !targetPlotId} className="min-h-11 rounded-full bg-forest px-5 py-2.5 text-sm font-semibold text-paper disabled:opacity-50">{busy ? 'Assigning…' : 'Assign record'}</button>
        {records.length === 0 && <p className="text-xs text-stone sm:col-span-3">No deceased records are currently visible to this administrator.</p>}
      </form>

      <div className="mt-8 grid gap-3 rounded-2xl bg-paper p-4 shadow-sm sm:grid-cols-3 lg:grid-cols-6">
        <input aria-label="Search plots" placeholder="Search plot number or code" value={query} onChange={(e) => { setQuery(e.target.value); setPage(1) }} className="min-h-11 rounded-xl border border-stone-light px-3 text-sm" />
        <SelectField id="plot-filter-cemetery" label="Cemetery" value={cemeteryFilter} onChange={(e) => { setCemeteryFilter(e.target.value); setSectionFilter('all'); setRowFilter('all'); setPage(1) }} className="text-xs"><option value="all">All cemeteries</option>{cemeteries.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</SelectField>
        <SelectField id="plot-filter-section" label="Section" value={sectionFilter} onChange={(e) => { setSectionFilter(e.target.value); setRowFilter('all'); setPage(1) }} className="text-xs"><option value="all">All sections</option>{sectionOptions.map((item) => <option key={item.id} value={item.id}>{item.name} ({item.code})</option>)}</SelectField>
        <SelectField id="plot-filter-row" label="Row" value={rowFilter} onChange={(e) => { setRowFilter(e.target.value); setPage(1) }} className="text-xs"><option value="all">All rows</option>{rowOptions.map((item) => <option key={item.id} value={item.id}>{item.label} ({item.code})</option>)}</SelectField>
        <SelectField id="plot-filter-status" label="Status" value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value); setPage(1) }} className="text-xs"><option value="all">All statuses</option><option value="available">Available</option><option value="reserved">Reserved</option><option value="occupied">Occupied</option><option value="unavailable">Under maintenance</option></SelectField>
        <SelectField id="plot-filter-archived" label="Archived" value={archiveFilter} onChange={(e) => { setArchiveFilter(e.target.value); setPage(1) }} className="text-xs"><option value="active">Active plots</option><option value="archived">Archived plots</option><option value="all">All plots</option></SelectField>
      </div>
      {loading ? <p className="py-12 text-center text-stone" role="status">Loading plots…</p> : visible.length ? <div className="mt-5 overflow-x-auto rounded-2xl bg-paper shadow-sm"><table className="w-full min-w-[980px] text-left text-sm"><thead className="border-b border-stone-light text-xs uppercase tracking-wide text-stone"><tr><th className="p-4">Plot</th><th className="p-4">Code</th><th className="p-4">Cemetery / section / row</th><th className="p-4">Status</th><th className="p-4">Occupancy</th><th className="p-4">Actions</th></tr></thead><tbody>{visible.map((plot) => { const row = rows.find((item) => item.id === plot.row_id); const section = sections.find((item) => item.id === row?.section_id); const cemetery = cemeteries.find((item) => item.id === section?.cemetery_id); const count = occupancy.get(plot.id) ?? 0; return <tr key={plot.id} className="border-b border-stone-light last:border-0"><td className="p-4 font-semibold text-forest">{plot.plot_number}</td><td className="p-4">{plot.plot_code}</td><td className="p-4">{[cemetery?.name, section?.name, row?.label].filter(Boolean).join(' · ')}</td><td className="p-4">{statusLabels[plot.status] ?? plot.status}{plot.archived_at && <span className="ml-2 text-xs text-stone">· Archived</span>}</td><td className="p-4">{count} / {plot.capacity}</td><td className="p-4"><div className="flex gap-3">{plot.archived_at ? <ConfirmButton message={`Restore plot ${plot.plot_number}?`} onConfirm={() => handleRestore(plot)} className="font-semibold text-forest underline">Restore</ConfirmButton> : <><button type="button" onClick={() => startEdit(plot)} className="font-semibold text-forest underline">Edit</button>{count === 0 && <ConfirmButton message={`Archive plot ${plot.plot_number}?`} onConfirm={() => handleArchive(plot)} className="font-semibold text-stone underline">Archive</ConfirmButton>}</>}</div></td></tr>})}</tbody></table></div> : <div className="mt-5"><EmptyState>No plots match these filters. Choose a row and add one or more plot codes.</EmptyState></div>}
      <Pagination page={page} pageCount={pageCount} onPageChange={setPage} />
    </section>
  )
}
