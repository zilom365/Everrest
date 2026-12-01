import { NavLink, Outlet } from 'react-router-dom'

const links = [
  { to: '/admin', label: 'Overview', end: true },
  { to: '/admin/cemeteries', label: 'Cemeteries' },
  { to: '/admin/sections', label: 'Sections' },
  { to: '/admin/rows', label: 'Rows' },
  { to: '/admin/plots', label: 'Plots' },
  { to: '/admin/maps', label: 'Map editor' },
  { to: '/admin/memorials', label: 'Deceased records' },
  { to: '/admin/qr-codes', label: 'QR codes' },
  { to: '/admin/subscriptions', label: 'Subscriptions' },
]

export default function AdminLayout() {
  return (
    <>
      <nav aria-label="Administrator sections" className="border-b border-forest/10 bg-paper">
        <div className="page-shell flex gap-2 overflow-x-auto py-3">
          {links.map((link) => (
            <NavLink
              key={link.to}
              to={link.to}
              end={link.end}
              className={({ isActive }) => `shrink-0 rounded-full px-4 py-2 text-sm font-semibold ${isActive ? 'bg-forest text-paper' : 'text-forest hover:bg-sage-light'}`}
            >
              {link.label}
            </NavLink>
          ))}
        </div>
      </nav>
      <Outlet />
    </>
  )
}
