import { useState } from 'react'
import { Link, NavLink } from 'react-router-dom'
import { Menu, X } from 'lucide-react'

const navItems = [
  { label: 'Find a loved one', to: '/find' },
  { label: 'Cemetery map', to: '/#cemetery-map' },
  { label: 'Our approach', to: '/#how-it-works' },
]

function Brand() {
  return (
    <Link to="/" className="inline-flex items-center gap-2.5" aria-label="EverRest home">
      <span className="grid size-10 place-items-center rounded-full bg-forest text-sage-light">
        <svg viewBox="0 0 24 24" fill="none" className="size-5" aria-hidden="true">
          <path d="M12 20V8m0 7-5-4m5 1 5-5M6 20h12" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M12 4c2.2 0 3.5 1.5 3.5 3.2-1.7.2-3.5-.8-3.5-3.2Zm0 2.5C9.8 6.5 8.5 8 8.5 9.7c1.7.2 3.5-.8 3.5-3.2Z" fill="currentColor" />
        </svg>
      </span>
      <span className="font-display text-[1.55rem] leading-none tracking-[-0.04em] text-forest">EverRest</span>
    </Link>
  )
}

export default function Navbar() {
  const [menuOpen, setMenuOpen] = useState(false)

  return (
    <header className="relative z-20 border-b border-forest/8 bg-ivory/95 backdrop-blur">
      <div className="page-shell flex h-[76px] items-center justify-between">
        <Brand />
        <nav aria-label="Main navigation" className="hidden items-center gap-9 md:flex">
          {navItems.map((item) => (
            <NavLink key={item.label} to={item.to} className="text-sm font-medium text-stone transition hover:text-forest">
              {item.label}
            </NavLink>
          ))}
        </nav>
        <Link to="/find" className="hidden rounded-full bg-forest px-5 py-3 text-sm font-semibold text-paper transition hover:bg-forest-soft md:inline-flex">
          Find a memorial
        </Link>
        <button
          type="button"
          aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
          aria-expanded={menuOpen}
          onClick={() => setMenuOpen((open) => !open)}
          className="grid size-11 place-items-center rounded-full border border-forest/15 text-forest md:hidden"
        >
          {menuOpen ? <X size={20} /> : <Menu size={20} />}
        </button>
      </div>
      {menuOpen && (
        <nav aria-label="Mobile navigation" className="absolute inset-x-0 top-full border-b border-forest/10 bg-ivory px-4 pb-5 pt-2 shadow-lg md:hidden">
          <div className="page-shell flex flex-col gap-1">
            {navItems.map((item) => (
              <NavLink key={item.label} to={item.to} onClick={() => setMenuOpen(false)} className="rounded-xl px-3 py-3 text-sm font-medium text-forest hover:bg-sage-light">
                {item.label}
              </NavLink>
            ))}
            <Link to="/find" onClick={() => setMenuOpen(false)} className="mt-2 rounded-full bg-forest px-5 py-3 text-center text-sm font-semibold text-paper">
              Find a memorial
            </Link>
          </div>
        </nav>
      )}
    </header>
  )
}
