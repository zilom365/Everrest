import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, MapPin } from 'lucide-react'
import { fetchPublicCemeteryBySlug } from '../../services/cemeteryService.js'

export default function CemeteryDetailPage() {
  const { slug } = useParams()
  const [cemetery, setCemetery] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let alive = true
    fetchPublicCemeteryBySlug(slug)
      .then((result) => { if (alive) setCemetery(result) })
      .catch((loadError) => { if (alive) setError(loadError.message || 'Could not load this cemetery.') })
      .finally(() => { if (alive) setLoading(false) })
    return () => { alive = false }
  }, [slug])

  if (loading) return <section className="page-shell flex min-h-[50vh] items-center justify-center text-stone" role="status">Loading cemetery information…</section>
  if (error || !cemetery) return <section className="page-shell min-h-[55vh] py-16"><p className="rounded-2xl bg-paper p-5 text-sm text-stone" role={error ? 'alert' : undefined}>{error || 'This cemetery is not currently published.'}</p><Link to="/find" className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-forest underline"><ArrowLeft size={16} /> Search published cemeteries</Link></section>

  const address = [cemetery.street_address, cemetery.city, cemetery.region, cemetery.postal_code, cemetery.country_name || cemetery.country_code].filter(Boolean).join(', ')

  return (
    <section className="page-shell py-12 sm:py-16">
      <div className="mx-auto max-w-5xl">
        <div className="flex flex-wrap items-center justify-between gap-3"><Link to="/find" className="inline-flex items-center gap-2 text-sm font-semibold text-forest underline underline-offset-4"><ArrowLeft size={16} /> Back to search</Link><div className="flex flex-wrap gap-2"><Link to={`/cemeteries/${cemetery.id}/map`} className="rounded-full bg-forest px-4 py-2.5 text-sm font-semibold text-paper">Explore cemetery map</Link><Link to="/cemeteries/map" className="rounded-full border border-forest/20 px-4 py-2.5 text-sm font-semibold text-forest">All cemetery locations</Link></div></div>
        <article className="mt-6 overflow-hidden rounded-[28px] bg-paper shadow-sm">
          {cemetery.cover_image_url && <img src={cemetery.cover_image_url} alt={`${cemetery.name} grounds`} className="max-h-[440px] w-full object-cover" />}
          <div className="grid gap-8 p-7 sm:p-10 md:grid-cols-[1.5fr_0.8fr]">
            <div><p className="text-xs font-bold uppercase tracking-[0.2em] text-forest-soft">Published cemetery</p><h1 className="mt-3 font-display text-4xl text-forest sm:text-5xl">{cemetery.name}</h1>{address && <p className="mt-4 flex items-start gap-2 text-sm leading-6 text-stone"><MapPin size={18} className="mt-1 shrink-0 text-forest-soft" />{address}</p>}{cemetery.description && <p className="mt-6 whitespace-pre-line text-base leading-7 text-stone">{cemetery.description}</p>}</div>
            <aside className="rounded-2xl bg-sage-light/70 p-6"><h2 className="font-display text-2xl text-forest">Visitor information</h2>{cemetery.opening_hours && <p className="mt-4 text-sm leading-6 text-stone"><strong className="text-forest">Opening hours</strong><br />{cemetery.opening_hours}</p>}{(cemetery.contact_phone || cemetery.contact_email) && <div className="mt-4 space-y-2 text-sm text-stone"><strong className="text-forest">Contact</strong>{cemetery.contact_phone && <p>{cemetery.contact_phone}</p>}{cemetery.contact_email && <p><a href={`mailto:${cemetery.contact_email}`} className="underline underline-offset-4">{cemetery.contact_email}</a></p>}</div>}{cemetery.latitude !== null && cemetery.longitude !== null && <p className="mt-4 text-xs leading-5 text-stone">Coordinates: {cemetery.latitude}, {cemetery.longitude}</p>}<p className="mt-5 border-t border-forest/10 pt-4 text-xs leading-5 text-stone">The interactive cemetery map and grave locator are planned for a future phase.</p></aside>
          </div>
        </article>
      </div>
    </section>
  )
}
