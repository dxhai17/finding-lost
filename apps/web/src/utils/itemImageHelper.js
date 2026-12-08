import { resolveUploadUrl } from '../services/apiClient'
import placeholderImage from '../assets/mascot/13_buon.svg'

// Ảnh mặc định khi tin đăng chưa có ảnh hoặc ảnh bị lỗi / mất
export const ITEM_PLACEHOLDER_IMAGE = placeholderImage

export function getItemThumbnail(item) {
  if (item?.images && item.images.length > 0 && item.images[0].storageUrl) {
    return resolveUploadUrl(item.images[0].storageUrl)
  }
  return ITEM_PLACEHOLDER_IMAGE
}

// Dùng cho onError của <img>: ảnh tải lỗi (URL chết, file bị xóa) thì đổi sang ảnh mặc định
export function handleItemImageError(event) {
  const img = event.currentTarget
  if (img.dataset.fallbackApplied) return
  img.dataset.fallbackApplied = 'true'
  img.src = ITEM_PLACEHOLDER_IMAGE
}

export function formatShortDate(isoString) {
  if (!isoString) return ''
  return new Date(isoString).toLocaleDateString('vi-VN')
}

export function formatDateTime(isoString) {
  if (!isoString) return ''
  const date = new Date(isoString)
  if (Number.isNaN(date.getTime())) return ''
  return date.toLocaleString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  })
}

