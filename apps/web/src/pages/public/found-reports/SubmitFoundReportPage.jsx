import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { AlertCircle, HandHeart, MapPin, Calendar } from 'lucide-react'
import PublicHeader from '../../../components/PublicHeader'
import PastDateTimeInput from '../../../components/PastDateTimeInput'
import ImagePickerField from '../../../components/ImagePickerField'
import { useAuth } from '../../../contexts/useAuth'
import { itemService } from '../../../services/itemService'
import { foundReportService } from '../../../services/foundReportService'
import { getItemThumbnail, handleItemImageError, formatDateTime } from '../../../utils/itemImageHelper'
import { getVnNowLocalValue, isLocalValueInFuture, localValueToIso } from '../../../utils/vnDateTime'
import '../../../components/MemberForm.css'
import '../Home.css'
import './FoundReports.css'

// Lý do không gửi được báo cáo cho tin này (kiểm tra lại ở backend)
function getBlockedMessage(item, currentUser) {
  if (item.itemType !== 'LOST') return 'Chỉ có thể báo nhặt được cho tin báo mất đồ.'
  if (Number(item.userId) === Number(currentUser?.id)) return 'Đây là tin báo mất của chính bạn nên không thể báo nhặt được.'
  if (item.businessStatus !== 'OPEN') return 'Tin báo mất này đã được giải quyết.'
  return ''
}

function LostItemSummary({ item }) {
  return (
    <div className="p05-lost-summary">
      <div className="p05-lost-summary-img">
        <img src={getItemThumbnail(item)} alt={item.title} onError={handleItemImageError} />
      </div>
      <div style={{ minWidth: 0 }}>
        <span className="m01-type-badge m01-type-lost">LOST</span>
        <h2 className="p05-lost-summary-title">{item.title}</h2>
        <p className="p05-lost-summary-desc">{item.description}</p>
        <div className="p05-card-meta"><MapPin size={12} /><span>{item.approximateLocation}</span></div>
        <div className="p05-card-meta"><Calendar size={12} /><span>Mất lúc {formatDateTime(item.occurredAt)}</span></div>
      </div>
    </div>
  )
}

// Bước 2 của luồng báo nhặt được: gửi ảnh + mô tả minh chứng cho một tin báo mất
export default function SubmitFoundReportPage() {
  const { lostItemId } = useParams()
  const navigate = useNavigate()
  const { currentUser } = useAuth()

  const [lostItem, setLostItem] = useState(null)
  const [loadError, setLoadError] = useState('')
  const [description, setDescription] = useState('')
  const [foundLocation, setFoundLocation] = useState('')
  const [foundAt, setFoundAt] = useState(() => getVnNowLocalValue())
  const [images, setImages] = useState([])
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    let cancelled = false
    itemService
      .getItemById(lostItemId)
      .then((item) => {
        if (!cancelled) setLostItem(item)
      })
      .catch((err) => {
        if (!cancelled) setLoadError(err.message)
      })
    return () => {
      cancelled = true
    }
  }, [lostItemId])

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    if (images.length === 0) {
      setError('Vui lòng tải lên ít nhất 1 ảnh minh chứng món đồ nhặt được')
      return
    }
    if (isLocalValueInFuture(foundAt)) {
      setError('Thời gian nhặt được không được vượt quá ngày giờ hiện tại (GMT+7)')
      return
    }
    setSubmitting(true)
    try {
      const report = await foundReportService.submitFoundReport(lostItemId, {
        description,
        foundLocation,
        foundAt: localValueToIso(foundAt),
        files: images.map((img) => img.file),
      })
      navigate(`/found-reports/${report.id}`, { state: { justSubmitted: true } })
    } catch (err) {
      setError(err.message)
      setSubmitting(false)
    }
  }

  const blockedMessage = lostItem ? getBlockedMessage(lostItem, currentUser) : ''

  return (
    <div className="p01-home-wrapper">
      <PublicHeader />
      <main className="mf-page">
        <div className="mf-card">
          <h1 className="mf-heading">
            <HandHeart size={22} color="#2E7D32" />
            Gửi minh chứng nhặt được đồ
          </h1>
          <p className="mf-subheading">
            Chủ đồ sẽ nhận được thông báo kèm ảnh và mô tả của bạn để xác nhận có đúng món đã mất hay không.
          </p>

          {loadError && <div className="mf-alert mf-alert-error"><AlertCircle size={16} /><span>{loadError}</span></div>}
          {!lostItem && !loadError && <div className="mf-empty">Đang tải tin báo mất...</div>}

          {lostItem && <LostItemSummary item={lostItem} />}

          {lostItem && blockedMessage && (
            <div className="mf-alert mf-alert-info">
              <AlertCircle size={16} />
              <span>{blockedMessage} <Link to="/found-reports/new">Chọn tin báo mất khác</Link></span>
            </div>
          )}

          {lostItem && !blockedMessage && (
            <form className="mf-form" onSubmit={handleSubmit}>
              {error && <div className="mf-alert mf-alert-error"><AlertCircle size={16} /><span>{error}</span></div>}

              <div>
                <label className="mf-label" htmlFor="found-description">Mô tả món đồ bạn nhặt được *</label>
                <textarea id="found-description" className="mf-textarea" required maxLength={2000} value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Đặc điểm nhận dạng, tình trạng món đồ, hiện bạn đang giữ ở đâu..." />
              </div>

              <div className="mf-row">
                <div>
                  <label className="mf-label" htmlFor="found-location">Nơi nhặt được *</label>
                  <input id="found-location" className="mf-input" required maxLength={200} value={foundLocation}
                    onChange={(e) => setFoundLocation(e.target.value)} placeholder="VD: Ghế đá khu A" />
                </div>
                <div>
                  <span className="mf-label">Thời gian nhặt được *</span>
                  <PastDateTimeInput required value={foundAt} onChange={setFoundAt} />
                </div>
              </div>

              <ImagePickerField label="Ảnh minh chứng món đồ *" value={images} onChange={setImages} onLimit={setError}
                hint="Bắt buộc ít nhất 1 ảnh để chủ đồ đối chiếu." />

              <div className="mf-actions">
                <button type="submit" className="mf-btn mf-btn-primary" disabled={submitting}>
                  {submitting ? 'Đang gửi minh chứng...' : 'Gửi cho chủ đồ xác nhận'}
                </button>
                <Link to="/found-reports/new" className="mf-btn mf-btn-secondary">Quay lại</Link>
              </div>
            </form>
          )}
        </div>
      </main>
    </div>
  )
}
