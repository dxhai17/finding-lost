import { resolveUploadUrl } from '../services/apiClient'
import placeholderImage from '../assets/mascot/13_buon.svg'
import noImagePlaceholder from '../assets/mascot/13_buon_no_image.svg'

// Ảnh mặc định ở trang chi tiết tin khi tin chưa có ảnh hoặc ảnh bị lỗi / mất
export const ITEM_PLACEHOLDER_IMAGE = placeholderImage

// Ảnh mặc định (mascot + chữ "Không có dữ liệu ảnh") cho thẻ tin ở các danh sách, trước khi mở chi tiết
export const ITEM_NO_IMAGE_PLACEHOLDER = noImagePlaceholder

const getFirstImageUrl = (item) =>
  item?.images && item.images.length > 0 && item.images[0].storageUrl
    ? resolveUploadUrl(item.images[0].storageUrl)
    : ''

const applyFallback = (event, fallbackSrc) => {
  const img = event.currentTarget
  if (img.dataset.fallbackApplied) return
  img.dataset.fallbackApplied = 'true'
  img.src = fallbackSrc
}

// Ảnh đại diện của tin trong danh sách / thẻ tin
export function getItemThumbnail(item) {
  return getFirstImageUrl(item) || ITEM_NO_IMAGE_PLACEHOLDER
}

// Ảnh chính của tin ở trang / khung xem chi tiết
export function getItemDetailImage(item) {
  return getFirstImageUrl(item) || ITEM_PLACEHOLDER_IMAGE
}

// Dùng cho onError của <img> trong danh sách: ảnh tải lỗi (URL chết, file bị xóa) thì đổi sang ảnh mặc định
export function handleItemImageError(event) {
  applyFallback(event, ITEM_NO_IMAGE_PLACEHOLDER)
}

// Dùng cho onError của ảnh ở trang / khung xem chi tiết
export function handleItemDetailImageError(event) {
  applyFallback(event, ITEM_PLACEHOLDER_IMAGE)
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

