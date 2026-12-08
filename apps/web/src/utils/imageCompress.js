import imageCompression from 'browser-image-compression'

// Ảnh gốc người dùng được chọn tối đa 10MB; sau khi nén phải < 1MB (khớp giới hạn backend/Vercel ~4.5MB/request)
export const MAX_ORIGINAL_IMAGE_MB = 10
const TARGET_SIZE_MB = 0.8

export async function compressImage(file) {
  if (file.size > MAX_ORIGINAL_IMAGE_MB * 1024 * 1024) {
    throw new Error(`Ảnh "${file.name}" vượt quá ${MAX_ORIGINAL_IMAGE_MB}MB, vui lòng chọn ảnh nhỏ hơn`)
  }

  // GIF động sẽ mất hoạt ảnh khi nén; chỉ chấp nhận nếu đã đủ nhỏ
  if (file.type === 'image/gif') {
    if (file.size > TARGET_SIZE_MB * 1024 * 1024) {
      throw new Error(`Ảnh GIF "${file.name}" phải nhỏ hơn 1MB, vui lòng dùng JPG/PNG/WEBP`)
    }
    return file
  }

  if (file.size <= TARGET_SIZE_MB * 1024 * 1024) return file

  const compressed = await imageCompression(file, {
    maxSizeMB: TARGET_SIZE_MB,
    maxWidthOrHeight: 1920,
    useWebWorker: true,
  })

  // Thư viện trả về Blob/File có thể mất tên gốc, giữ lại để backend lấy đuôi file
  return new File([compressed], file.name, { type: compressed.type || file.type })
}

export function compressImages(files = []) {
  return Promise.all(files.map(compressImage))
}
