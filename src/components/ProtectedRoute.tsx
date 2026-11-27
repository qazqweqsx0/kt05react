import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuthStore } from '../auth-store'
import { SessionLoader } from './SessionLoader'

export function ProtectedRoute() {
  const status = useAuthStore((state) => state.status)
  const location = useLocation()

  if (status === 'checking') {
    return <SessionLoader />
  }

  if (status !== 'authenticated') {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />
  }

  return <Outlet />
}
