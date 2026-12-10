import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { AlertCircle, PackageSearch } from 'lucide-react'
import PublicHeader from '../../../components/PublicHeader'
import PastDateTimeInput from '../../../components/PastDateTimeInput'
import ImagePickerField from '../../../components/ImagePickerField'
import { NoticeDialog } from '../../../components/ActionDialogs'
import { itemService } from '../../../services/itemService'
import { lostItemService } from '../../../services/lostItemService'
import { getVnNowLocalValue, isLocalValueInFuture, localValueToIso } from '../../../utils/vnDateTime'
import '../../../components/MemberForm.css'
import '../Home.css'

const EMPTY_FORM = { categoryId: '', title: '', description: '', approximateLocation: '' }

// Trang đăng tin báo mất đồ: chỉ có một loại tin (LOST), không chọn loại như trang cũ
export default function ReportLostItemPage() {
  const navigate = useNavigate()
  const [categories, setCategories] = useState([])
  const [form, setForm] = useState(EMPTY_FORM)
  const [occurredAt, setOccurredAt] = useState(() => getVnNowLocalValue())
  const [images, setImages] = useState([])
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [missingImageOpen, setMissingImageOpen] = useState(false)

  useEffect(() => {
    let cancelled = false
    itemService
      .getCategories()
      .then((list) => {
        if (cancelled) return
        setCategories(list)
        if (list.length > 0) setForm((prev) => ({ ...prev, categoryId: String(list[0].id) }))
      })
      .catch((err) => {
        if (!cancelled) setError(err.message)
      })
    return () => {
      cancelled = true
    }
  }, [])

  const updateField = (field) => (e) => setForm((prev) => ({ ...prev, [field]: e.target.value }))

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    // Tin báo mất bắt buộc có ít nhất 1 ảnh (backend cũng kiểm tra lại)
    if (images.length === 0) {
      setMissingImageOpen(true)
      return
    }
    if (isLocalValueInFuture(occurredAt)) {
      setError('Thời gian bị mất không được vượt quá ngày giờ hiện tại (GMT+7)')
      return
    }
    setSubmitting(true)
    try {
      const created = await lostItemService.createLostItem({
        ...form,
        occurredAt: localValueToIso(occurredAt),
        files: images.map((img) => img.file),
      })
      navigate(`/items/${created.id}`)
    } catch (err) {
      setError(err.message)
      setSubmitting(false)
    }
  }

  return (
    <div className="p01-home-wrapper">
      <PublicHeader />
      <main className="mf-page">
        <div className="mf-card">
          <h1 className="mf-heading">
            <PackageSearch size={22} color="#C2410C" />
            Đăng tin báo mất đồ
          </h1>
          <p className="mf-subheading">
            Mô tả càng chi tiết càng dễ tìm lại. Khi có người nhặt được, bạn sẽ nhận được thông báo kèm ảnh và mô tả của họ để xác nhận.
          </p>

          {error && (
            <div className="mf-alert mf-alert-error" style={{ marginBottom: 14 }}>
              <AlertCircle size={16} />
              <span>{error}</span>
            </div>
          )}

          <form className="mf-form" onSubmit={handleSubmit}>
            <div className="mf-row">
              <div>
                <label className="mf-label" htmlFor="lost-category">Danh mục *</label>
                <select id="lost-category" className="mf-select" required value={form.categoryId} onChange={updateField('categoryId')}>
                  {categories.map((cat) => (
                    <option key={cat.id} value={cat.id}>{cat.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mf-label" htmlFor="lost-title">Tiêu đề *</label>
                <input id="lost-title" className="mf-input" required maxLength={200} value={form.title}
                  onChange={updateField('title')} placeholder="VD: Mất ví da màu đen" />
              </div>
            </div>

            <div>
              <label className="mf-label" htmlFor="lost-description">Mô tả món đồ *</label>
              <textarea id="lost-description" className="mf-textarea" required maxLength={3000} value={form.description}
                onChange={updateField('description')} placeholder="Màu sắc, nhãn hiệu, đặc điểm nhận dạng..." />
            </div>

            <div className="mf-row">
              <div>
                <label className="mf-label" htmlFor="lost-location">Khu vực bị mất *</label>
                <input id="lost-location" className="mf-input" required maxLength={200} value={form.approximateLocation}
                  onChange={updateField('approximateLocation')} placeholder="VD: Thư viện tầng 2" />
              </div>
              <div>
                <span className="mf-label">Thời gian bị mất *</span>
                <PastDateTimeInput required value={occurredAt} onChange={setOccurredAt} />
              </div>
            </div>

            <ImagePickerField label="Hình ảnh món đồ *" value={images} onChange={setImages} onLimit={setError} />

            <div className="mf-actions">
              <button type="submit" className="mf-btn mf-btn-primary" disabled={submitting || categories.length === 0}>
                {submitting ? 'Đang đăng tin...' : 'Đăng tin báo mất'}
              </button>
              <Link to="/" className="mf-btn mf-btn-secondary">Hủy</Link>
            </div>
          </form>
        </div>
      </main>

      <NoticeDialog
        open={missingImageOpen}
        title="Thiếu ảnh món đồ"
        message="Vui lòng tải lên ít nhất 1 ảnh món đồ bị mất để người nhặt được dễ đối chiếu, sau đó bấm Đăng tin lại."
        onClose={() => setMissingImageOpen(false)}
      />
    </div>
  )
}
