import { useEffect, useRef } from 'react'
import { ImagePlus, X } from 'lucide-react'
import './MemberForm.css'

const ACCEPTED_TYPES = 'image/jpeg,image/png,image/webp,image/gif'

/**
 * Chọn tối đa `max` ảnh, có xem trước và nút xóa từng ảnh.
 * value: [{ file, previewUrl }]; onChange nhận mảng mới; onLimit gọi khi chọn vượt số lượng.
 */
export default function ImagePickerField({ label, value, onChange, max = 5, onLimit, hint }) {
  // Giữ danh sách hiện tại để thu hồi URL xem trước khi rời trang
  const latestRef = useRef(value)
  useEffect(() => {
    latestRef.current = value
  }, [value])
  useEffect(() => () => latestRef.current.forEach((img) => URL.revokeObjectURL(img.previewUrl)), [])

  const isFull = value.length >= max

  const handlePick = (e) => {
    const picked = Array.from(e.target.files || [])
    e.target.value = ''
    if (picked.length === 0) return

    const slots = max - value.length
    if (picked.length > slots && onLimit) onLimit(`Chỉ được tải lên tối đa ${max} ảnh`)
    const added = picked.slice(0, slots).map((file) => ({ file, previewUrl: URL.createObjectURL(file) }))
    onChange([...value, ...added])
  }

  const handleRemove = (index) => {
    URL.revokeObjectURL(value[index].previewUrl)
    onChange(value.filter((_, idx) => idx !== index))
  }

  return (
    <div>
      <span className="mf-label">{label}</span>
      <label className={`mf-image-picker-btn ${isFull ? 'is-full' : ''}`}>
        <ImagePlus size={16} />
        <span>
          Chọn ảnh ({value.length}/{max})
        </span>
        <input type="file" accept={ACCEPTED_TYPES} multiple disabled={isFull} onChange={handlePick} hidden />
      </label>
      {hint && <div className="mf-hint">{hint}</div>}

      {value.length > 0 && (
        <div className="mf-image-grid">
          {value.map((img, idx) => (
            <div key={img.previewUrl} className="mf-image-thumb">
              <img src={img.previewUrl} alt={`Ảnh ${idx + 1}`} />
              <button type="button" className="mf-image-remove" onClick={() => handleRemove(idx)} aria-label="Xóa ảnh">
                <X size={12} />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
