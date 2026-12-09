import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { Bell } from 'lucide-react'
import { useAuth } from '../contexts/useAuth'
import { notificationService } from '../services/notificationService'

const REFRESH_INTERVAL_MS = 60 * 1000

// Chuông thông báo cho mọi loại tài khoản: hiện số chưa đọc, bấm vào mở trang /notifications
export default function NotificationBell() {
  const { isAuthenticated } = useAuth()
  const [unreadCount, setUnreadCount] = useState(0)

  useEffect(() => {
    if (!isAuthenticated) return undefined

    let cancelled = false
    const refresh = () => {
      notificationService
        .getUnreadCount()
        .then((count) => {
          if (!cancelled) setUnreadCount(count)
        })
        .catch(() => {})
    }

    refresh()
    const timer = setInterval(refresh, REFRESH_INTERVAL_MS)
    window.addEventListener('focus', refresh)
    return () => {
      cancelled = true
      clearInterval(timer)
      window.removeEventListener('focus', refresh)
    }
  }, [isAuthenticated])

  if (!isAuthenticated) return null

  return (
    <Link
      to="/notifications"
      className="a01-bell-btn"
      aria-label={unreadCount > 0 ? `${unreadCount} thông báo chưa đọc` : 'Thông báo'}
      title="Thông báo"
    >
      <Bell size={18} />
      {unreadCount > 0 && <span className="a01-bell-badge">{unreadCount > 99 ? '99+' : unreadCount}</span>}
    </Link>
  )
}
