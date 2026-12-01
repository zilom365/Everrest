import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { AdminHeader, AdminMessage, FormField, SelectField, TextAreaField } from '../../components/admin/AdminPrimitives.jsx'
import { getAdminDeceasedRecord, getAdminMemorialHierarchy, getAdminPrivateDetails, listAdminDeceasedRecords, saveAdminDeceasedRecord, saveAdminPrivateDetails } from '../../services/adminMemorialService.js'

const freshRecord = {
  public_name: '', public_slug: '', plot_id: '', birth_year: '', death_year: '', short_biography: '',
  status: 'draft', show_location: false, archived_at: null,
  show_birth_year: true, show_death_year: true, show_birth_date: false, show_death_date: false,
  show_burial_date: false, show_place_of_birth: false, show_biography: true,
  show_personal_description: true, show_photos: true, show_memory_journey: true,
  family_contributions_enabled: true,
}
const freshPrivate = { legal_first_name: '', legal_middle_name: '', legal_last_name: '', date_of_birth: '', date_of_death: '', burial_date: '', place_of_birth: '', personal_description: '', family_contact_name: '', family_contact_email: '', private_notes: '' }

function slugify(value) { return value.toLocaleLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') }
function isUuid(value) { return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value ?? '') }
function Check({ id, checked, onChange, children }) { return <label htmlFor={id} className="flex items-start gap-3 text-sm leading-5 text-forest"><input id={id} type="checkbox" checked={Boolean(checked)} onChange={(event) => onChange(event.target.checked)} className="mt-1 accent-forest" />{children}</label> }

export default function AdminMemorialEditorPage({ isNew: newRecord = false }) {
  const { recordId } = useParams()
  const navigate = useNavigate()
  const isNew = newRecord || recordId === 'new'
  const [record, setRecord] = useState(freshRecord)
  const [privateDetails, setPrivateDetails] = useState(freshPrivate)
  const [hierarchy, setHierarchy] = useState({ cemeteries: [], sections: [], rows: [], plots: [] })
  const [allRecords, setAllRecords] = useState([])
  const [cemeteryId, setCemeteryId] = useState('')
  const [sectionId, setSectionId] = useState('')
  const [rowId, setRowId] = useState('')
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  useEffect(() => {
    let active = true
    if (!isNew && !isUuid(recordId)) {
      setError('This memorial link does not contain a valid record ID. Return to Deceased records and open the record from its list. If you just registered it, check that the save completed before opening it.')
      setLoading(false)
      return () => { active = false }
    }
    const jobs = [getAdminMemorialHierarchy(), listAdminDeceasedRecords()]
    if (!isNew) jobs.push(getAdminDeceasedRecord(recordId), getAdminPrivateDetails(recordId))
    Promise.all(jobs).then((results) => {
      if (!active) return
      const [levels, deceased, savedRecord, savedDetails] = results
      setHierarchy(levels); setAllRecords(deceased)
      if (!isNew) {
        setRecord({ ...freshRecord, ...savedRecord, birth_year: savedRecord.birth_year ?? '', death_year: savedRecord.death_year ?? '' })
        setPrivateDetails({ ...freshPrivate, ...savedDetails, date_of_birth: savedDetails.date_of_birth ?? '', date_of_death: savedDetails.date_of_death ?? '', burial_date: savedDetails.burial_date ?? '' })
        const plot = levels.plots.find((item) => item.id === savedRecord.plot_id)
        const row = levels.rows.find((item) => item.id === plot?.row_id)
        const section = levels.sections.find((item) => item.id === row?.section_id)
        setCemeteryId(section?.cemetery_id ?? ''); setSectionId(section?.id ?? ''); setRowId(row?.id ?? '')
      }
    }).catch((loadError) => { if (active) setError(loadError.message || 'Could not load this memorial record.') })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [recordId, isNew])

  const sectionOptions = hierarchy.sections.filter((item) => item.cemetery_id === cemeteryId && item.is_active)
  const rowOptions = hierarchy.rows.filter((item) => item.section_id === sectionId && item.is_active)
  const occupancy = useMemo(() => {
    const counts = new Map()
    for (const item of allRecords) counts.set(item.plot_id, (counts.get(item.plot_id) ?? 0) + 1)
    return counts
  }, [allRecords])
  const plotOptions = hierarchy.plots.filter((plot) => {
    if (plot.row_id !== rowId) return false
    const used = occupancy.get(plot.id) ?? 0
    const isCurrent = plot.id === record.plot_id
    return isCurrent || (used < Number(plot.capacity) && ['available', 'occupied'].includes(plot.status))
  })

  function updateRecord(field, value) { setRecord((current) => ({ ...current, [field]: value })) }
  function updatePrivate(field, value) { setPrivateDetails((current) => ({ ...current, [field]: value })) }

  async function save(event) {
    event.preventDefault(); setBusy(true); setError(''); setNotice('')
    try {
      if (!record.plot_id) throw new Error('Choose the cemetery, section, row, and plot for this person.')
      const generatedSlug = slugify(record.public_name) || 'memorial'
      const payload = {
        ...record,
        public_name: record.public_name.trim() || null,
        public_slug: record.public_slug.trim() || `${generatedSlug}-${crypto.randomUUID().slice(0, 8)}`,
        plot_id: record.plot_id,
        birth_year: record.birth_year === '' ? (privateDetails.date_of_birth ? Number(privateDetails.date_of_birth.slice(0, 4)) : null) : Number(record.birth_year),
        death_year: record.death_year === '' ? (privateDetails.date_of_death ? Number(privateDetails.date_of_death.slice(0, 4)) : null) : Number(record.death_year),
        short_biography: record.short_biography.trim() || null,
        published_at: record.status === 'published' ? record.published_at : null,
        archived_at: record.archived_at || null,
      }
      const saved = await saveAdminDeceasedRecord(payload, isNew ? null : recordId)
      await saveAdminPrivateDetails(saved.id, Object.fromEntries(Object.entries(privateDetails).map(([key, value]) => [key, value === '' ? null : value])))
      if (isNew) navigate(`/admin/memorials/${saved.id}`, { replace: true })
      else { setRecord({ ...record, ...saved }); setNotice('Memorial record saved. Plot capacity and occupancy are checked by the database.') }
    } catch (saveError) { setError(saveError.message || 'Could not save this memorial record.') }
    finally { setBusy(false) }
  }

  if (loading) return <section className="page-shell py-16 text-center text-stone" role="status">Loading record…</section>
  if (!isNew && !isUuid(recordId)) return <section className="page-shell py-12 sm:py-16"><AdminHeader title="Invalid memorial link" description="This page needs a valid memorial record ID." /><AdminMessage error={error} /><Link to="/admin/memorials" className="mt-6 inline-flex font-semibold text-forest underline">← Return to deceased records</Link></section>

  return <section className="page-shell py-12 sm:py-16">
    <Link to="/admin/memorials" className="text-sm font-semibold text-forest underline">← All deceased records</Link>
    <div className="mt-5"><AdminHeader title={isNew ? 'Register a deceased person' : (record.public_name || 'Edit memorial')} description="Enter only information that is available and approved for use. Private details stay in the administrator area." action={!isNew && <Link to={`/admin/memorials/${recordId}/manage`} className="rounded-full border border-forest/20 px-5 py-3 text-sm font-semibold text-forest">Photos, Memory Journey & family</Link>} /></div>
    <AdminMessage error={error} notice={notice} />
    <form onSubmit={save} className="mt-8 space-y-6">
      <section className="rounded-3xl bg-paper p-6 shadow-sm sm:p-8">
        <h2 className="font-display text-2xl text-forest">Memorial profile</h2>
        <div className="mt-5 grid gap-4 md:grid-cols-2">
          <FormField id="public-name" label="Name shown on the memorial" required={record.status === 'published'} maxLength={160} value={record.public_name ?? ''} onChange={(event) => updateRecord('public_name', event.target.value)} />
          <FormField id="public-slug" label="Stable memorial link (optional to edit)" pattern="[a-z0-9]+(-[a-z0-9]+)*" maxLength={160} value={record.public_slug ?? ''} onChange={(event) => updateRecord('public_slug', event.target.value)} placeholder="Generated from the name when saved" />
          <FormField id="birth-year" label="Birth year (public only if enabled)" type="number" min="1000" max="9999" value={record.birth_year ?? ''} onChange={(event) => updateRecord('birth_year', event.target.value)} />
          <FormField id="death-year" label="Death year (public only if enabled)" type="number" min="1000" max="9999" value={record.death_year ?? ''} onChange={(event) => updateRecord('death_year', event.target.value)} />
          <TextAreaField id="public-biography" label="Biography" maxLength={5000} value={record.short_biography ?? ''} onChange={(event) => updateRecord('short_biography', event.target.value)} className="md:col-span-2" />
        </div>
      </section>

      <section className="rounded-3xl bg-paper p-6 shadow-sm sm:p-8">
        <h2 className="font-display text-2xl text-forest">Burial assignment</h2>
        <p className="mt-2 text-sm leading-6 text-stone">Choose an existing plot. The database validates capacity and updates plot occupancy automatically.</p>
        <div className="mt-5 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          <SelectField id="burial-cemetery" label="Cemetery" required value={cemeteryId} onChange={(event) => { setCemeteryId(event.target.value); setSectionId(''); setRowId(''); updateRecord('plot_id', '') }}><option value="">Choose cemetery</option>{hierarchy.cemeteries.filter((item) => item.status !== 'archived').map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</SelectField>
          <SelectField id="burial-section" label="Section" required value={sectionId} onChange={(event) => { setSectionId(event.target.value); setRowId(''); updateRecord('plot_id', '') }}><option value="">Choose section</option>{sectionOptions.map((item) => <option key={item.id} value={item.id}>{item.name} ({item.code})</option>)}</SelectField>
          <SelectField id="burial-row" label="Row" required value={rowId} onChange={(event) => { setRowId(event.target.value); updateRecord('plot_id', '') }}><option value="">Choose row</option>{rowOptions.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}</SelectField>
          <SelectField id="burial-plot" label="Available plot" required value={record.plot_id ?? ''} onChange={(event) => updateRecord('plot_id', event.target.value)}><option value="">Choose plot</option>{plotOptions.map((item) => <option key={item.id} value={item.id}>{item.plot_number} · {occupancy.get(item.id) ?? 0}/{item.capacity} assigned</option>)}</SelectField>
        </div>
      </section>

      <section className="rounded-3xl bg-paper p-6 shadow-sm sm:p-8">
        <h2 className="font-display text-2xl text-forest">Private details</h2>
        <p className="mt-2 text-sm text-stone">Only authorized cemetery administrators can read these details. Public fields are controlled below.</p>
        <div className="mt-5 grid gap-4 md:grid-cols-2">
          <FormField id="legal-first" label="Legal first name" maxLength={120} value={privateDetails.legal_first_name ?? ''} onChange={(event) => updatePrivate('legal_first_name', event.target.value)} />
          <FormField id="legal-middle" label="Legal middle name" maxLength={120} value={privateDetails.legal_middle_name ?? ''} onChange={(event) => updatePrivate('legal_middle_name', event.target.value)} />
          <FormField id="legal-last" label="Legal last name" maxLength={120} value={privateDetails.legal_last_name ?? ''} onChange={(event) => updatePrivate('legal_last_name', event.target.value)} />
          <FormField id="date-of-birth" label="Exact date of birth" type="date" value={privateDetails.date_of_birth ?? ''} onChange={(event) => updatePrivate('date_of_birth', event.target.value)} />
          <FormField id="date-of-death" label="Exact date of death" type="date" value={privateDetails.date_of_death ?? ''} onChange={(event) => updatePrivate('date_of_death', event.target.value)} />
          <FormField id="burial-date" label="Burial date" type="date" value={privateDetails.burial_date ?? ''} onChange={(event) => updatePrivate('burial_date', event.target.value)} />
          <FormField id="place-of-birth" label="Place of birth" maxLength={240} value={privateDetails.place_of_birth ?? ''} onChange={(event) => updatePrivate('place_of_birth', event.target.value)} />
          <FormField id="family-contact-name" label="Family contact name (private)" maxLength={120} value={privateDetails.family_contact_name ?? ''} onChange={(event) => updatePrivate('family_contact_name', event.target.value)} />
          <FormField id="family-contact-email" label="Family contact email (private)" type="email" maxLength={254} value={privateDetails.family_contact_email ?? ''} onChange={(event) => updatePrivate('family_contact_email', event.target.value)} />
          <TextAreaField id="personal-description" label="Personal description" maxLength={5000} value={privateDetails.personal_description ?? ''} onChange={(event) => updatePrivate('personal_description', event.target.value)} className="md:col-span-2" />
          <TextAreaField id="private-notes" label="Private administrative notes" maxLength={5000} value={privateDetails.private_notes ?? ''} onChange={(event) => updatePrivate('private_notes', event.target.value)} className="md:col-span-2" />
        </div>
      </section>

      <section className="rounded-3xl bg-paper p-6 shadow-sm sm:p-8">
        <h2 className="font-display text-2xl text-forest">Privacy and publication</h2>
        <p className="mt-2 text-sm text-stone">Only checked fields are included in the public-safe memorial response.</p>
        <div className="mt-5 grid gap-3 md:grid-cols-2 lg:grid-cols-3">
          {[
            ['show_birth_year', 'Show birth year'], ['show_death_year', 'Show death year'], ['show_birth_date', 'Show exact birth date'],
            ['show_death_date', 'Show exact death date'], ['show_burial_date', 'Show burial date'], ['show_place_of_birth', 'Show place of birth'],
            ['show_biography', 'Show biography'], ['show_personal_description', 'Show personal description'], ['show_location', 'Show cemetery, section, row, and plot'],
            ['show_photos', 'Show approved photographs'], ['show_memory_journey', 'Show approved Memory Journey events'], ['family_contributions_enabled', 'Allow authorized family to submit suggestions'],
          ].map(([key, label]) => <Check key={key} id={`privacy-${key}`} checked={record[key]} onChange={(value) => updateRecord(key, value)}>{label}</Check>)}
        </div>
        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          <SelectField id="memorial-status" label="Publication status" value={record.status} onChange={(event) => updateRecord('status', event.target.value)}><option value="draft">Draft</option><option value="unpublished">Unpublished</option><option value="published">Published</option></SelectField>
          <Check id="memorial-archived" checked={Boolean(record.archived_at)} onChange={(value) => updateRecord('archived_at', value ? new Date().toISOString() : null)}>Archive this record and remove it from public views</Check>
        </div>
        {!isNew && <p className="mt-5 text-xs text-stone">Created {record.created_at ? new Date(record.created_at).toLocaleString() : '—'} · Updated {record.updated_at ? new Date(record.updated_at).toLocaleString() : '—'}</p>}
      </section>
      <div className="flex flex-wrap gap-3"><button type="submit" disabled={busy} className="min-h-11 rounded-full bg-forest px-6 text-sm font-semibold text-paper disabled:opacity-60">{busy ? 'Saving…' : (isNew ? 'Register memorial' : 'Save memorial')}</button><Link to="/admin/memorials" className="inline-flex min-h-11 items-center rounded-full border border-stone-light px-6 text-sm font-semibold text-forest">Cancel</Link></div>
    </form>
  </section>
}
