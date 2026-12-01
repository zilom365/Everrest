import { Link } from 'react-router-dom'
import { ArrowUpRight } from 'lucide-react'

export default function Footer() {
  return (
    <footer className="bg-forest-deep text-paper">
      <div className="page-shell grid gap-12 py-14 md:grid-cols-[1.5fr_1fr_1fr] md:py-16">
        <div>
          <Link to="/" className="font-display text-3xl tracking-[-0.04em]">EverRest</Link>
          <p className="mt-4 max-w-sm text-sm leading-6 text-paper/65">
            A gentler way to find a resting place, share a story, and keep a life close.
          </p>
        </div>
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-sage">Explore</p>
          <div className="mt-5 flex flex-col gap-3 text-sm text-paper/75">
            <Link className="w-fit hover:text-paper" to="/find">Find a loved one</Link>
            <Link className="w-fit hover:text-paper" to="/subscriptions">Membership plans</Link>
            <Link className="w-fit hover:text-paper" to="/login">Family sign in</Link>
            <a className="w-fit hover:text-paper" href="/#cemetery-map">Cemetery map</a>
            <a className="w-fit hover:text-paper" href="/#how-it-works">How it works</a>
          </div>
        </div>
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-sage">For cemetery teams</p>
          <p className="mt-5 text-sm leading-6 text-paper/65">Thoughtful tools for the people who care for a place of remembrance.</p>
          <a href="mailto:hello@everrest.example" className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-paper hover:text-sage">
            Get in touch <ArrowUpRight size={15} />
          </a>
        </div>
      </div>
      <div className="border-t border-paper/10">
        <div className="page-shell flex flex-col gap-2 py-5 text-xs text-paper/45 sm:flex-row sm:items-center sm:justify-between">
          <span>© {new Date().getFullYear()} EverRest. Made with care.</span>
          <span>Remember beautifully.</span>
        </div>
      </div>
    </footer>
  )
}
