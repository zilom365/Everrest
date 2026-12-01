import { Navigate, useLocation } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext.jsx'

function LoadingMessage() {
  return <div className="page-shell flex min-h-[55vh] items-center justify-center py-16" role="status">Checking your account…</div>
}

export default function RequireAuth({ children, adminOnly = false }) {
  const { user, isPlatformAdmin, isLoading } = useAuth()
  const location = useLocation()

  if (isLoading) return <LoadingMessage />
  if (!user) {
    const destination = adminOnly ? '/admin/login' : '/login'
    return <Navigate to={destination} replace state={{ from: location }} />
  }
  if (adminOnly && !isPlatformAdmin) return <Navigate to="/admin/login?reason=not-admin" replace />
  return children
}
