import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router'
import { AlertCircle, Bell, CheckCheck, CheckCircle2, EyeOff, HandHeart, XCircle } from 'lucide-react'
import PublicHeader from '../../../components/PublicHeader'
import { notificationService } from '../../../services/notificationService'
import { formatDateTime } from '../../../utils/itemImageHelper'
import '../../../components/MemberForm.css'
import '../Home.css'
import './Notifications.css'

const TYPE_ICONS = {
  FOUND_REPORT_SUBMITTED: HandHeart,
  FOUND_REPORT_CONFIRMED: CheckCircle2,
  FOUND_REPORT_REJECTED: XCircle,
  LOST_ITEM_RESOLVED: EyeOff,
}

function NotificationRow({ notification, onOpen }) {
  const Icon = TYPE_ICONS[notification.type] || Bell
  return (
    <li>
      <button type="button" className={`p07-row ${notification.isRead ? '' : 'is-unread'}`} onClick={() => onOpen(notification)}>
        <span className={`p07-icon p07-icon-${notification.type.toLowerCase()}`}><Icon size={17} /></span>
        <span className="p07-body">
          <span className="p07-title">{notification.title}</span>
          <span className="p07-message">{notification.message}</span>
          <span className="p07-time">{formatDateTime(notification.createdAt)}</span>
        </span>
        {!notification.isRead && <span className="p07-dot" aria-label="Chưa đọc" />}
      </button>
    </li>
  )
}

// Trang thông báo dùng chung cho mọi loại tài khoản
export default function NotificationsPage() {
  const navigate = useNavigate()
  const [notifications, setNotifications] = useState([])
  const [unreadCount, setUnreadCount] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let cancelled = false
    notificationService
      .getMyNotifications()
      .then((data) => {
        if (cancelled) return
        setNotifications(data.items)
        setUnreadCount(data.unreadCount)
      })
      .catch((err) => {
        if (!cancelled) setError(err.message)
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [])

  const handleOpen = async (notification) => {
    if (!notification.isRead) {
      try {
        await notificationService.markAsRead(notification.id)
      } catch {
        // Không chặn việc mở trang nếu chỉ lỗi đánh dấu đã đọc
      }
    }
    if (notification.link) navigate(notification.link)
    else {
      setNotifications((prev) => prev.map((n) => (n.id === notification.id ? { ...n, isRead: true } : n)))
      setUnreadCount((prev) => Math.max(0, prev - (notification.isRead ? 0 : 1)))
    }
  }

  const handleMarkAll = async () => {
    try {
      await notificationService.markAllAsRead()
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })))
      setUnreadCount(0)
    } catch (err) {
      setError(err.message)
    }
  }

  return (
    <div className="p01-home-wrapper">
      <PublicHeader />
      <main className="mf-page">
        <div className="mf-card">
          <div className="p07-header">
            <h1 className="mf-heading"><Bell size={21} color="#2E7D32" />Thông báo</h1>
            <button type="button" className="mf-btn mf-btn-secondary p07-mark-all" onClick={handleMarkAll} disabled={unreadCount === 0}>
              <CheckCheck size={15} />Đánh dấu đã đọc tất cả
            </button>
          </div>
          <p className="mf-subheading">{unreadCount > 0 ? `Bạn có ${unreadCount} thông báo chưa đọc.` : 'Bạn đã đọc hết thông báo.'}</p>

          {error && <div className="mf-alert mf-alert-error" style={{ marginBottom: 12 }}><AlertCircle size={16} /><span>{error}</span></div>}

          {loading ? (
            <div className="mf-empty">Đang tải thông báo...</div>
          ) : notifications.length === 0 ? (
            <div className="mf-empty">Chưa có thông báo nào.</div>
          ) : (
            <ul className="p07-list">
              {notifications.map((n) => (
                <NotificationRow key={n.id} notification={n} onOpen={handleOpen} />
              ))}
            </ul>
          )}
        </div>
      </main>
    </div>
  )
}
