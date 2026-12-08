import { Routes, Route, Navigate, useLocation } from 'react-router'
import HomePage from '../pages/public/HomePage'
import ExploreItemsPage from '../pages/public/ExploreItemsPage'
import ItemDetailPage from '../pages/public/ItemDetailPage'
import AuthPage from '../pages/public/AuthPage'
import CreateItemPage from '../pages/public/CreateItemPage'
import MyClaimsPage from '../pages/public/MyClaimsPage'
import AdminDashboardPage from '../pages/admin/AdminDashboardPage'
import UserManagementPage from '../pages/admin/UserManagementPage'
import CategoryManagementPage from '../pages/admin/CategoryManagementPage'
import AuditLogPage from '../pages/admin/AuditLogPage'
import StaffDashboardPage from '../pages/staff/StaffDashboardPage'
import ItemModerationPage from '../pages/staff/ItemModerationPage'
import ClaimsManagementPage from '../pages/staff/ClaimsManagementPage'
import ClaimVerificationHandoverPage from '../pages/staff/ClaimVerificationHandoverPage'

import { useAuth } from '../contexts/useAuth'
import { canUsePortal } from '../utils/portalPaths'

function ProtectedCreateItemRoute() {
  const { currentUser, loadingAuth } = useAuth()
  if (!loadingAuth && (currentUser?.role === 'ADMIN' || currentUser?.role === 'MODERATOR')) {
    return <Navigate to={currentUser.role === 'ADMIN' ? '/admin' : '/staff'} replace />
  }
  return <CreateItemPage />
}

// Mỗi tài khoản chỉ dùng cổng của mình: ADMIN ở /admin/*, MODERATOR ở /staff/*.
// Vào nhầm cổng thì chuyển sang trang tương ứng của cổng đúng (giữ nguyên query như ?claimId=).
function PortalRoute({ portal, counterpart, children }) {
  const { currentUser, loadingAuth } = useAuth()
  const { search } = useLocation()
  if (!loadingAuth && counterpart) {
    const otherPortal = portal === 'admin' ? 'staff' : 'admin'
    if (canUsePortal(currentUser, otherPortal)) {
      return <Navigate to={`${counterpart}${search}`} replace />
    }
  }
  return children
}

export default function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<HomePage />} />
      <Route path="/login" element={<AuthPage defaultMode="login" />} />
      <Route path="/register" element={<AuthPage defaultMode="register" />} />
      <Route path="/search" element={<ExploreItemsPage />} />
      <Route path="/items" element={<ExploreItemsPage />} />
      <Route path="/items/new" element={<ProtectedCreateItemRoute />} />
      <Route path="/my-claims" element={<MyClaimsPage />} />
      <Route path="/items/detail" element={<ItemDetailPage />} />
      <Route path="/items/:id" element={<ItemDetailPage />} />
      <Route path="/item/:id" element={<ItemDetailPage />} />
      <Route path="/admin" element={<PortalRoute portal="admin" counterpart="/staff"><AdminDashboardPage /></PortalRoute>} />
      <Route path="/admin/users" element={<PortalRoute portal="admin" counterpart="/staff"><UserManagementPage /></PortalRoute>} />
      <Route path="/admin/categories" element={<PortalRoute portal="admin" counterpart="/staff"><CategoryManagementPage /></PortalRoute>} />
      <Route path="/admin/audit" element={<PortalRoute portal="admin" counterpart="/staff"><AuditLogPage /></PortalRoute>} />
      <Route path="/admin/review" element={<PortalRoute portal="admin" counterpart="/staff/review"><ItemModerationPage portal="admin" /></PortalRoute>} />
      <Route path="/admin/claims" element={<PortalRoute portal="admin" counterpart="/staff/claims"><ClaimsManagementPage portal="admin" /></PortalRoute>} />
      <Route path="/admin/handover" element={<PortalRoute portal="admin" counterpart="/staff/handover"><ClaimVerificationHandoverPage portal="admin" /></PortalRoute>} />
      <Route path="/staff" element={<PortalRoute portal="staff" counterpart="/admin"><StaffDashboardPage /></PortalRoute>} />
      <Route path="/staff/review" element={<PortalRoute portal="staff" counterpart="/admin/review"><ItemModerationPage /></PortalRoute>} />
      <Route path="/staff/claims" element={<PortalRoute portal="staff" counterpart="/admin/claims"><ClaimsManagementPage /></PortalRoute>} />
      <Route path="/staff/handover" element={<PortalRoute portal="staff" counterpart="/admin/handover"><ClaimVerificationHandoverPage /></PortalRoute>} />
      <Route path="/moderator" element={<PortalRoute portal="staff" counterpart="/admin"><StaffDashboardPage /></PortalRoute>} />
      <Route path="/moderator/review" element={<PortalRoute portal="staff" counterpart="/admin/review"><ItemModerationPage /></PortalRoute>} />
      <Route path="/moderator/claims" element={<PortalRoute portal="staff" counterpart="/admin/claims"><ClaimsManagementPage /></PortalRoute>} />
      <Route path="/moderator/handover" element={<PortalRoute portal="staff" counterpart="/admin/handover"><ClaimVerificationHandoverPage /></PortalRoute>} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
