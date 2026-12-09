import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { AlertCircle, HandHeart, MapPin, Calendar, Search } from 'lucide-react'
import PublicHeader from '../../../components/PublicHeader'
import { useAuth } from '../../../contexts/useAuth'
import { lostItemService } from '../../../services/lostItemService'
import { getItemThumbnail, handleItemImageError, formatShortDate } from '../../../utils/itemImageHelper'
import '../../../components/MemberForm.css'
import '../Home.css'
import './FoundReports.css'

function LostItemCard({ item, isOwn }) {
  const content = (
    <>
      <div className="p05-card-img">
        <img src={getItemThumbnail(item)} alt={item.title} onError={handleItemImageError} />
      </div>
      <h3 className="p05-card-title" title={item.title}>{item.title}</h3>
      <div className="p05-card-meta"><MapPin size={12} /><span>{item.approximateLocation}</span></div>
      <div className="p05-card-meta"><Calendar size={12} /><span>{formatShortDate(item.occurredAt)}</span></div>
      <div className="p05-card-action">{isOwn ? 'Tin báo mất của bạn' : 'Tôi nhặt được món này'}</div>
    </>
  )

  // Tin do chính mình đăng mất thì không thể tự báo nhặt được
  if (isOwn) return <div className="p05-card is-own">{content}</div>
  return <Link to={`/found-reports/new/${item.id}`} className="p05-card">{content}</Link>
}

// Bước 1 của luồng báo nhặt được: chọn đúng tin báo mất tương ứng với món đồ nhặt được
export default function ChooseLostItemPage() {
  const { currentUser } = useAuth()
  const [keyword, setKeyword] = useState('')
  const [appliedKeyword, setAppliedKeyword] = useState('')
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let cancelled = false
    lostItemService
      .getOpenLostItems({ keyword: appliedKeyword })
      .then((list) => {
        if (!cancelled) {
          setItems(list)
          setError('')
        }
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
  }, [appliedKeyword])

  const handleSearch = (e) => {
    e.preventDefault()
    setLoading(true)
    setAppliedKeyword(keyword)
  }

  return (
    <div className="p01-home-wrapper">
      <PublicHeader />
      <main className="mf-page mf-page-wide">
        <div className="mf-card">
          <h1 className="mf-heading">
            <HandHeart size={22} color="#2E7D32" />
            Bạn nhặt được đồ?
          </h1>
          <p className="mf-subheading">
            Chọn tin báo mất trùng với món đồ bạn nhặt được, sau đó gửi ảnh và mô tả để chủ đồ xác nhận.
          </p>

          <form className="p05-search-bar" onSubmit={handleSearch}>
            <input className="mf-input" value={keyword} onChange={(e) => setKeyword(e.target.value)}
              placeholder="Tìm theo tên món đồ, mô tả, khu vực..." aria-label="Tìm tin báo mất" />
            <button type="submit" className="mf-btn mf-btn-secondary"><Search size={15} />Tìm</button>
          </form>

          {error && (
            <div className="mf-alert mf-alert-error" style={{ marginBottom: 14 }}>
              <AlertCircle size={16} /><span>{error}</span>
            </div>
          )}

          {loading ? (
            <div className="mf-empty">Đang tải các tin báo mất...</div>
          ) : items.length === 0 ? (
            <div className="mf-empty">Không có tin báo mất nào đang mở{appliedKeyword ? ' khớp với từ khóa' : ''}.</div>
          ) : (
            <div className="p05-grid">
              {items.map((item) => (
                <LostItemCard key={item.id} item={item} isOwn={Number(item.userId) === Number(currentUser?.id)} />
              ))}
            </div>
          )}
        </div>
      </main>
    </div>
  )
}
