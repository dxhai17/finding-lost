import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import {
  Search, Flame, Check, Bookmark, MapPin, Calendar,
  RotateCcw, Tag, Filter, ChevronLeft, ChevronRight, X,
} from 'lucide-react'
import PublicHeader from '../../components/PublicHeader'
import { useAuth } from '../../contexts/useAuth'
import { itemService } from '../../services/itemService'
import { getItemThumbnail, handleItemImageError, formatShortDate } from '../../utils/itemImageHelper'
import bannerExploreMascot from '../../assets/explore/banner-explore-mascot.png'
import './Home.css'
import './ExploreItems.css'

const PAGE_SIZE = 10

// Tạo danh sách trang gọn: 1 … 4 5 [6] 7 8 … 20
function buildPageList(current, total) {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1)
  const pages = new Set([1, total, current, current - 1, current + 1])
  if (current <= 3) [2, 3, 4].forEach((n) => pages.add(n))
  if (current >= total - 2) [total - 1, total - 2, total - 3].forEach((n) => pages.add(n))
  const sorted = [...pages].filter((n) => n >= 1 && n <= total).sort((a, b) => a - b)
  const result = []
  sorted.forEach((n, idx) => {
    if (idx > 0 && n - sorted[idx - 1] > 1) result.push('…')
    result.push(n)
  })
  return result
}

export default function ExploreItemsPage() {
  const [searchParams] = useSearchParams()
  const { isAuthenticated } = useAuth()

  const [keyword, setKeyword] = useState(() => searchParams.get('keyword') || '')
  const [selectedType, setSelectedType] = useState('all')
  const [categoryId, setCategoryId] = useState('all')
  const [locationText, setLocationText] = useState('')
  const [mineOnly, setMineOnly] = useState(false)

  const [categories, setCategories] = useState([])
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [page, setPage] = useState(1)
  const [filterOpen, setFilterOpen] = useState(false)
  const resultsTopRef = useRef(null)

  useEffect(() => {
    itemService
      .getCategories()
      .then((cats) => setCategories(cats))
      .catch(() => setCategories([]))
  }, [])

  const fetchItems = useCallback(async (overrideParams) => {
    setLoading(true)
    setError('')
    try {
      const q = overrideParams || {
        keyword,
        type: selectedType === 'all' ? 'ALL' : selectedType.toUpperCase(),
        categoryId,
        location: locationText,
        mine: mineOnly,
      }
      const data = await itemService.getItems(q)
      setItems(data)
      setPage(1)
    } catch (err) {
      setError(err.message)
      setItems([])
    } finally {
      setLoading(false)
    }
  }, [keyword, selectedType, categoryId, locationText, mineOnly])

  useEffect(() => {
    let cancelled = false
    itemService
      .getItems({
        keyword,
        type: selectedType === 'all' ? 'ALL' : selectedType.toUpperCase(),
        categoryId,
        location: locationText,
        mine: mineOnly,
      })
      .then((data) => {
        if (!cancelled) {
          setItems(data)
          setPage(1)
          setError('')
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err.message)
          setItems([])
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [keyword, selectedType, categoryId, locationText, mineOnly])

  const handleReset = () => {
    setKeyword('')
    setSelectedType('all')
    setCategoryId('all')
    setLocationText('')
    setMineOnly(false)
    fetchItems({ keyword: '', type: 'ALL', categoryId: 'all', location: '', mine: false })
  }

  const totalPages = Math.max(1, Math.ceil(items.length / PAGE_SIZE))
  const currentPage = Math.min(page, totalPages)
  const pagedItems = useMemo(
    () => items.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE),
    [items, currentPage]
  )

  const handleChangePage = (nextPage) => {
    if (nextPage < 1 || nextPage > totalPages || nextPage === currentPage) return
    setPage(nextPage)
    resultsTopRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  const lostCount = items.filter((i) => i.itemType === 'LOST').length
  const foundCount = items.filter((i) => i.itemType === 'FOUND').length

  return (
    <div className="p02-page-wrapper">
      <PublicHeader />

      {/* ==================== MAIN CONTENT ==================== */}
      <main className="p02-main">
        <section className="p02-banner-card">
          <div className="p02-banner-text">
            <h1 className="p02-banner-title">Tìm đồ thất lạc</h1>
            <p className="p02-banner-subtitle">
              Tra cứu thông tin đồ thất lạc và nhặt được trong toàn trường nhanh chóng, chính xác.
            </p>
          </div>

          <div className="p02-banner-graphic">
            <img src={bannerExploreMascot} alt="" className="p02-banner-img" />
          </div>
        </section>

        {/* ---------------- 2 Column Layout: danh sách (trái) + bộ lọc (phải) ---------------- */}
        <div className="p02-content-grid">
          {/* Left Column: Results List */}
          <section className="p02-results-col" ref={resultsTopRef}>
            <div className="p02-results-top-header">
              <h2 className="p02-results-title-count">
                Kết quả tìm kiếm <span>({items.length} tin)</span>
              </h2>
              <button
                type="button"
                className="p02-btn-toggle-filter"
                aria-expanded={filterOpen}
                aria-controls="p02-filter-panel"
                onClick={() => setFilterOpen((v) => !v)}
              >
                <Filter size={14} />
                <span>Bộ lọc</span>
              </button>
            </div>

            {/* Tabs Row */}
            <div className="p02-filter-tabs-row">
              <button
                type="button"
                className={`p02-tab-pill ${selectedType === 'all' ? 'active' : ''}`}
                onClick={() => setSelectedType('all')}
              >
                <span>Tất cả ({items.length})</span>
              </button>
              <button
                type="button"
                className={`p02-tab-pill ${selectedType === 'lost' ? 'active' : ''}`}
                onClick={() => setSelectedType('lost')}
              >
                <Flame size={12} color={selectedType === 'lost' ? '#FFFFFF' : '#E65100'} />
                <span>Báo mất ({lostCount})</span>
              </button>
              <button
                type="button"
                className={`p02-tab-pill ${selectedType === 'found' ? 'active' : ''}`}
                onClick={() => setSelectedType('found')}
              >
                <Check size={12} color={selectedType === 'found' ? '#FFFFFF' : '#2E7D32'} />
                <span>Nhặt được ({foundCount})</span>
              </button>
            </div>

            {error && (
              <div style={{ padding: 14, borderRadius: 10, background: '#FEF2F2', color: '#B91C1C', marginBottom: 14 }}>
                {error}
              </div>
            )}

            {loading ? (
              <div style={{ padding: 40, textAlign: 'center', color: '#64748B' }}>
                Đang tải danh sách đồ thất lạc...
              </div>
            ) : items.length === 0 ? (
              <div
                style={{
                  padding: 40,
                  textAlign: 'center',
                  background: '#FFFFFF',
                  borderRadius: 16,
                  border: '1px dashed #CBD5E1',
                  color: '#64748B',
                }}
              >
                Không tìm thấy tin đăng nào phù hợp bộ lọc hiện tại.
              </div>
            ) : (
              <div className="p02-cards-list">
                {pagedItems.map((item) => (
                  <Link key={item.id} to={`/items/${item.id}`} className="p02-list-card">
                    <div className="p02-list-card-img">
                      <img src={getItemThumbnail(item)} alt={item.title} onError={handleItemImageError} />
                    </div>

                    <div className="p02-list-card-body">
                      <div className="p01-card-top-row">
                        <div className="p02-list-card-badges">
                          <span className={`m01-type-badge ${item.itemType === 'FOUND' ? 'm01-type-found' : 'm01-type-lost'}`}>
                            {item.itemType}
                          </span>
                          {item.publicationStatus === 'HIDDEN' && (
                            <span className="p02-list-card-hidden">HIDDEN</span>
                          )}
                        </div>
                        <button
                          type="button"
                          className="p01-card-bookmark-btn"
                          aria-label="Lưu tin"
                          onClick={(e) => {
                            e.preventDefault()
                            e.stopPropagation()
                          }}
                        >
                          <Bookmark size={15} />
                        </button>
                      </div>

                      <h3 className="p02-list-card-title">{item.title}</h3>

                      <div className="p02-card-meta-box">
                        <div className="p02-card-meta-line">
                          <MapPin size={12} />
                          <span>{item.approximateLocation}</span>
                        </div>
                        <div className="p02-card-meta-line">
                          <Calendar size={12} />
                          <span>{formatShortDate(item.occurredAt)} • {item.businessStatus}</span>
                        </div>
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            )}

            {!loading && items.length > PAGE_SIZE && (
              <nav className="p02-pagination-wrap" aria-label="Phân trang kết quả">
                <button
                  type="button"
                  className="p02-page-btn"
                  onClick={() => handleChangePage(currentPage - 1)}
                  disabled={currentPage === 1}
                  aria-label="Trang trước"
                >
                  <ChevronLeft size={16} />
                  <span className="p02-page-btn-text">Trước</span>
                </button>

                {buildPageList(currentPage, totalPages).map((n, idx) =>
                  n === '…' ? (
                    <span key={`gap-${idx}`} className="p02-page-gap">…</span>
                  ) : (
                    <button
                      key={n}
                      type="button"
                      className={`p02-page-btn p02-page-num ${n === currentPage ? 'active' : ''}`}
                      onClick={() => handleChangePage(n)}
                      aria-current={n === currentPage ? 'page' : undefined}
                    >
                      {n}
                    </button>
                  )
                )}

                <button
                  type="button"
                  className="p02-page-btn"
                  onClick={() => handleChangePage(currentPage + 1)}
                  disabled={currentPage === totalPages}
                  aria-label="Trang sau"
                >
                  <span className="p02-page-btn-text">Sau</span>
                  <ChevronRight size={16} />
                </button>
              </nav>
            )}
          </section>

          {/* Right Column: Filter (thu gọn thành nút bật/tắt trên mobile) */}
          <aside className={`p02-filter-card ${filterOpen ? 'open' : ''}`} id="p02-filter-panel">
            <div className="p02-filter-header">
              <div className="p02-filter-title">
                <Filter size={15} />
                <span>Bộ lọc tìm kiếm</span>
              </div>
              <div className="p02-filter-header-actions">
                <button type="button" className="p02-btn-reset-filter" onClick={handleReset}>
                  <RotateCcw size={11} />
                  <span>Xóa lọc</span>
                </button>
                <button
                  type="button"
                  className="p02-btn-close-filter"
                  aria-label="Đóng bộ lọc"
                  onClick={() => setFilterOpen(false)}
                >
                  <X size={16} />
                </button>
              </div>
            </div>

            {/* Keyword Field */}
            <div className="p02-filter-group">
              <label className="p02-group-label">Từ khóa</label>
              <div className="p02-keyword-input-wrap">
                <Search size={14} color="#8B9E94" />
                <input
                  type="text"
                  value={keyword}
                  onChange={(e) => setKeyword(e.target.value)}
                />
              </div>
            </div>

            {/* Type Field */}
            <div className="p02-filter-group">
              <label className="p02-group-label">Loại tin</label>
              <div className="p02-type-options-list">
                <div
                  className={`p02-type-option-row ${selectedType === 'all' ? 'active' : ''}`}
                  onClick={() => setSelectedType('all')}
                >
                  <div className="p02-option-left">
                    <span className={`p02-custom-check ${selectedType === 'all' ? 'checked' : ''}`}>
                      {selectedType === 'all' && <Check size={11} />}
                    </span>
                    <span>Tất cả</span>
                  </div>
                </div>

                <div
                  className={`p02-type-option-row ${selectedType === 'lost' ? 'active' : ''}`}
                  onClick={() => setSelectedType('lost')}
                >
                  <div className="p02-option-left">
                    <span className={`p02-custom-check ${selectedType === 'lost' ? 'checked' : ''}`}>
                      {selectedType === 'lost' && <Check size={11} />}
                    </span>
                    <span>Báo mất</span>
                  </div>
                  <span className="m01-type-badge m01-type-lost">LOST</span>
                </div>

                <div
                  className={`p02-type-option-row ${selectedType === 'found' ? 'active' : ''}`}
                  onClick={() => setSelectedType('found')}
                >
                  <div className="p02-option-left">
                    <span className={`p02-custom-check ${selectedType === 'found' ? 'checked' : ''}`}>
                      {selectedType === 'found' && <Check size={11} />}
                    </span>
                    <span>Nhặt được</span>
                  </div>
                  <span className="m01-type-badge m01-type-found">FOUND</span>
                </div>
              </div>
            </div>

            {/* Category Select */}
            <div className="p02-filter-group">
              <label className="p02-group-label">Danh mục</label>
              <div className="p02-filter-select-wrap" style={{ padding: 0 }}>
                <Tag size={13} style={{ marginLeft: 10 }} />
                <select
                  value={categoryId}
                  onChange={(e) => setCategoryId(e.target.value)}
                  style={{
                    flex: 1,
                    border: 'none',
                    background: 'transparent',
                    padding: '9px 8px',
                    fontSize: 13,
                    outline: 'none',
                  }}
                >
                  <option value="all">Tất cả danh mục</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Location Input */}
            <div className="p02-filter-group">
              <label className="p02-group-label">Khu vực</label>
              <div className="p02-keyword-input-wrap">
                <MapPin size={14} color="#8B9E94" />
                <input
                  type="text"
                  value={locationText}
                  onChange={(e) => setLocationText(e.target.value)}
                />
              </div>
            </div>

            {isAuthenticated && (
              <div className="p02-filter-group">
                <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={mineOnly}
                    onChange={(e) => setMineOnly(e.target.checked)}
                  />
                  <span>Chỉ xem tin của tôi</span>
                </label>
              </div>
            )}

            <button type="button" className="p02-btn-apply-filter" onClick={() => { fetchItems(); setFilterOpen(false) }}>
              <Search size={14} />
              <span>Áp dụng bộ lọc</span>
            </button>
          </aside>

        </div>
      </main>
    </div>
  )
}
