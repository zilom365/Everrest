import { Link, useSearchParams } from 'react-router-dom'
import { ArrowLeft, Search } from 'lucide-react'
import CemeterySearchForm from '../../components/forms/CemeterySearchForm.jsx'

export default function FindLovedOnePage() {
  const [searchParams] = useSearchParams()
  const query = searchParams.get('q')?.trim()

  return (
    <section className="page-shell flex min-h-[65vh] items-center py-16 sm:py-24">
      <div className="mx-auto w-full max-w-2xl rounded-[28px] bg-paper p-7 shadow-[0_20px_70px_-45px_rgba(16,44,37,0.35)] sm:p-12">
        <div className="mb-6 grid size-12 place-items-center rounded-full bg-sage-light text-forest"><Search size={20} /></div>
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-forest-soft">Find a loved one</p>
        <h1 className="mt-3 font-display text-4xl tracking-[-0.04em] text-forest sm:text-5xl">A thoughtful place to begin.</h1>
        <p className="mt-4 max-w-lg text-base leading-7 text-stone">Search by name, cemetery, or location. The public directory will be connected when cemetery records are set up.</p>
        <div className="mt-8"><CemeterySearchForm /></div>
        {query && (
          <div className="mt-7 rounded-2xl border border-sage/70 bg-sage-light/50 p-5" role="status">
            <p className="text-sm font-semibold text-forest">Search ready for “{query}”</p>
            <p className="mt-1.5 text-sm leading-6 text-stone">There are no cemetery records connected yet. Your search will work once the directory is set up.</p>
          </div>
        )}
        <Link to="/" className="mt-8 inline-flex items-center gap-2 text-sm font-semibold text-forest hover:text-forest-soft"><ArrowLeft size={16} /> Back to EverRest</Link>
      </div>
    </section>
  )
}
