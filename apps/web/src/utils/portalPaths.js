// Đường dẫn gốc của từng cổng quản trị. Các trang dùng chung giữa Admin và Cán bộ hỗ trợ
// (kiểm duyệt tin, yêu cầu nhận đồ, bàn giao) build link theo cổng đang mở để không bị nhảy cổng.
export const PORTAL_BASE = {
  admin: '/admin',
  staff: '/staff',
}

export function getPortalBase(portal) {
  return portal === 'admin' ? PORTAL_BASE.admin : PORTAL_BASE.staff
}

// Cổng mặc định của một tài khoản (dùng ở trang public khi cần dẫn sang trang quản lý)
export function getPortalForRole(role) {
  return role === 'ADMIN' ? 'admin' : 'staff'
}

// Mỗi cổng chỉ dành cho đúng một vai trò, không có chuyện Admin dùng cổng Cán bộ hay ngược lại
export const PORTAL_ROLE = {
  admin: 'ADMIN',
  staff: 'MODERATOR',
}

export function canUsePortal(user, portal) {
  return Boolean(user && user.role === PORTAL_ROLE[portal === 'admin' ? 'admin' : 'staff'])
}
