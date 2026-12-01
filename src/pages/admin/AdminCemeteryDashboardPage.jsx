import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { AdminHeader, AdminMessage } from '../../components/admin/AdminPrimitives.jsx'
import { fetchCemeteryStatistics } from '../../services/adminCemeteryService.js'

const stats = [
  ['Total cemeteries', 'total_cemeteries'],
  ['Total sections', 'total_sections'],
  ['Total rows', 'total_rows'],
  ['Total plots', 'total_plots'],
  ['Available plots', 'available_plots'],
  ['Reserved plots', 'reserved_plots'],
  ['Occupied plots', 'occupied_plots'],
  ['Under maintenance', 'maintenance_plots'],
]

export default function AdminCemeteryDashboardPage() {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let alive = true
    fetchCemeteryStatistics()
      .then((result) => { if (alive) setData(result) })
      .catch((loadError) => { if (alive) setError(loadError.message || 'Could not load cemetery statistics.') })
      .finally(() => { if (alive) setLoading(false) })
    return () => { alive = false }
  }, [])

  return (
    <section className="page-shell py-12 sm:py-16">
      <AdminHeader title="Cemetery management" description="Manage cemetery information, sections, rows, and burial plots. Counts come directly from Supabase." />
      <AdminMessage error={error} />
      {loading ? <p className="py-12 text-center text-stone" role="status">Loading cemetery statistics…</p> : data && (
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {stats.map(([label, key]) => <article key={key} className="rounded-2xl bg-paper p-5 shadow-sm"><p className="text-xs font-semibold uppercase tracking-[0.12em] text-stone">{label}</p><p className="mt-2 font-display text-3xl text-forest">{Number(data[key] ?? 0)}</p></article>)}
        </div>
      )}
      <div className="mt-9 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          ['/admin/cemeteries', 'Cemeteries', 'Create, update, search, and publish cemetery records.'],
          ['/admin/sections', 'Sections', 'Organize each cemetery into named sections.'],
          ['/admin/rows', 'Rows', 'Manage row labels and unique codes within sections.'],
          ['/admin/plots', 'Plots', 'Manage availability, capacity, and record assignments.'],
          ['/admin/maps', 'Map editor', 'Set real location coordinates and build saved internal layouts.'],
          ['/admin/memorials', 'Deceased records', 'Create and publish memorials, add photographs and life events, and review family suggestions.'],
        ].map(([to, title, description]) => <Link key={to} to={to} className="rounded-3xl border border-stone-light bg-paper p-6 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"><h2 className="font-display text-2xl text-forest">{title}</h2><p className="mt-2 text-sm leading-6 text-stone">{description}</p><span className="mt-5 inline-block text-sm font-semibold text-forest underline underline-offset-4">Manage {title.toLowerCase()}</span></Link>)}
      </div>
    </section>
  )
}
