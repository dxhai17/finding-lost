import { Navigate, useLocation } from 'react-router'
import { useAuth } from '../contexts/useAuth'

// Trang chỉ dành cho tài khoản USER (đăng tin báo mất, báo nhặt được).
// Mỗi USER đều có thể vừa mất đồ vừa nhặt được đồ, nên không phân biệt theo vai trò con.
// Khách -> trang đăng nhập; Admin / Cán bộ -> cổng quản trị của mình (trừ khi allowStaff).
export default function MemberOnlyRoute({ children, allowStaff = false }) {
  const { currentUser, isAuthenticated, loadingAuth } = useAuth()
  const location = useLocation()

  if (loadingAuth) return null
  if (!isAuthenticated) return <Navigate to="/login" replace state={{ from: location.pathname }} />
  if (allowStaff) return children
  if (currentUser.role === 'ADMIN') return <Navigate to="/admin" replace />
  if (currentUser.role === 'MODERATOR') return <Navigate to="/staff" replace />
  return children
}
