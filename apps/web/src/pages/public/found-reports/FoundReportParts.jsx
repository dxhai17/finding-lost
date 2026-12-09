// Các khối hiển thị của trang chi tiết báo cáo nhặt được đồ
import { CheckCircle2, Clock, XCircle, Phone, Mail, User } from 'lucide-react'
import { resolveUploadUrl } from '../../../services/apiClient'
import { ITEM_NO_IMAGE_PLACEHOLDER, handleItemImageError } from '../../../utils/itemImageHelper'

const STATUS_VIEW = {
  PENDING: { icon: Clock, className: 'p06-status-pending', label: 'Đang chờ chủ đồ xác nhận' },
  CONFIRMED: { icon: CheckCircle2, className: 'p06-status-confirmed', label: 'Chủ đồ đã xác nhận đúng món' },
  REJECTED: { icon: XCircle, className: 'p06-status-rejected', label: 'Chủ đồ báo không đúng món đã mất' },
}

export function ReportStatusBanner({ status, ownerNote }) {
  const view = STATUS_VIEW[status] || STATUS_VIEW.PENDING
  const Icon = view.icon
  return (
    <div className={`p06-status ${view.className}`}>
      <Icon size={18} />
      <div>
        <strong>{view.label}</strong>
        {ownerNote && <div className="p06-status-note">Ghi chú: {ownerNote}</div>}
      </div>
    </div>
  )
}

// Lưới ảnh, bấm vào để xem phóng to
export function ImageGallery({ images, title, onOpen }) {
  if (!images || images.length === 0) {
    return (
      <div className="p06-gallery">
        <img className="p06-gallery-img" src={ITEM_NO_IMAGE_PLACEHOLDER} alt="Không có ảnh" />
      </div>
    )
  }
  return (
    <div className="p06-gallery">
      {images.map((img, idx) => {
        const url = resolveUploadUrl(img.storageUrl)
        return (
          <button type="button" key={img.id} className="p06-gallery-btn" onClick={() => onOpen(url)}
            aria-label={`Xem ảnh ${idx + 1} của ${title}`}>
            <img className="p06-gallery-img" src={url} alt={`${title} - ảnh ${idx + 1}`} onError={handleItemImageError} />
          </button>
        )
      })}
    </div>
  )
}

export function ContactCard({ title, person }) {
  if (!person) return null
  return (
    <div className="p06-contact">
      <div className="p06-contact-title">{title}</div>
      <div className="p06-contact-line"><User size={13} /><span>{person.fullName}</span></div>
      {person.email && <div className="p06-contact-line"><Mail size={13} /><span>{person.email}</span></div>}
      {person.phone && <div className="p06-contact-line"><Phone size={13} /><span>{person.phone}</span></div>}
    </div>
  )
}

export function InfoLine({ label, value }) {
  return (
    <div className="p06-info-line">
      <span className="p06-info-label">{label}</span>
      <span>{value}</span>
    </div>
  )
}
