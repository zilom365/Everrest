import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { AdminHeader, AdminMessage } from '../../components/admin/AdminPrimitives.jsx'
import { getAdminCemetery, listAdminSections } from '../../services/adminCemeteryService.js'

export default function AdminCemeteryDetailPage() {
  const { cemeteryId } = useParams()
  const [cemetery, setCemetery] = useState(null)
  const [sections, setSections] = useState([])
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let alive = true
    Promise.all([getAdminCemetery(cemeteryId), listAdminSections()])
      .then(([item, allSections]) => { if (alive) { setCemetery(item); setSections(allSections.filter((section) => section.cemetery_id === cemeteryId)) } })
      .catch((loadError) => { if (alive) setError(loadError.message || 'Could not load cemetery details.') })
      .finally(() => { if (alive) setLoading(false) })
    return () => { alive = false }
  }, [cemeteryId])

  if (loading) return <section className="page-shell py-16 text-center text-stone" role="status">Loading cemetery…</section>
  if (!cemetery) return <section className="page-shell py-12"><AdminMessage error={error || 'Cemetery not found.'}/><Link className="mt-6 inline-block text-forest underline" to="/admin/cemeteries">Back to cemeteries</Link></section>

  return (
    <section className="page-shell py-12 sm:py-16">
      <AdminHeader title={cemetery.name} description="Cemetery details and its assigned sections." action={<Link to="/admin/cemeteries" className="rounded-full border border-stone-light px-5 py-3 text-sm font-semibold text-forest">All cemeteries</Link>} />
      <AdminMessage error={error} />
      <div className="mt-8 grid gap-5 md:grid-cols-[1fr_1.4fr]">
        <article className="rounded-3xl bg-paper p-6 shadow-sm">
          {cemetery.cover_image_url && <img src={cemetery.cover_image_url} alt={`${cemetery.name} cover`} className="mb-5 h-48 w-full rounded-2xl object-cover" />}
          <p className="text-xs font-semibold uppercase tracking-wider text-forest-soft">{cemetery.status}</p>
          <p className="mt-3 text-sm text-stone">{[cemetery.street_address, cemetery.city, cemetery.region, cemetery.postal_code, cemetery.country_name || cemetery.country_code].filter(Boolean).join(', ') || 'No address entered'}</p>
          {cemetery.description && <p className="mt-4 whitespace-pre-line text-sm leading-6 text-stone">{cemetery.description}</p>}
          {cemetery.opening_hours && <p className="mt-4 text-sm text-stone"><strong className="text-forest">Opening hours:</strong> {cemetery.opening_hours}</p>}
          {cemetery.contact_is_public && <p className="mt-2 text-sm text-stone">{[cemetery.contact_phone, cemetery.contact_email].filter(Boolean).join(' · ')}</p>}
          {cemetery.latitude !== null && cemetery.longitude !== null && <p className="mt-3 text-xs text-stone">Coordinates: {cemetery.latitude}, {cemetery.longitude}</p>}
          <Link to={`/admin/cemeteries?edit=${cemetery.id}`} className="mt-5 inline-block text-sm font-semibold text-forest underline">Edit cemetery information</Link>
        </article>
        <article className="rounded-3xl bg-paper p-6 shadow-sm sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-3"><h2 className="font-display text-2xl text-forest">Sections ({sections.length})</h2><Link to={`/admin/sections?cemetery=${cemetery.id}`} className="rounded-full bg-forest px-4 py-2.5 text-sm font-semibold text-paper">Add or manage sections</Link></div>
          {sections.length ? <ul className="mt-5 divide-y divide-stone-light">{sections.map((section) => <li key={section.id} className="flex items-center justify-between gap-3 py-4"><div><p className="font-semibold text-forest">{section.name} <span className="ml-1 text-xs text-stone">({section.code})</span></p>{section.description && <p className="mt-1 text-sm text-stone">{section.description}</p>}</div><span className="text-xs text-stone">{section.is_active ? 'Active' : 'Archived'}</span></li>)}</ul> : <p className="mt-5 rounded-2xl border border-dashed border-stone-light p-5 text-sm text-stone">No sections yet. Add the first section to build this cemetery’s hierarchy.</p>}
        </article>
      </div>
    </section>
  )
}
