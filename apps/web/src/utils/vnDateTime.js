// Ngày giờ theo giờ Việt Nam (GMT+7), không phụ thuộc múi giờ của máy người dùng.
// Giá trị "local" dùng chung định dạng của <input type="datetime-local">: "YYYY-MM-DDTHH:mm".

export const VN_UTC_OFFSET = '+07:00'
const VN_OFFSET_MS = 7 * 60 * 60 * 1000

const pad2 = (n) => String(n).padStart(2, '0')

// Ngày, giờ, phút hiện tại theo GMT+7
export function getVnNow(nowMs = Date.now()) {
  const shifted = new Date(nowMs + VN_OFFSET_MS)
  return {
    date: shifted.toISOString().slice(0, 10),
    hour: shifted.getUTCHours(),
    minute: shifted.getUTCMinutes(),
  }
}

export function getVnNowLocalValue(nowMs = Date.now()) {
  const { date, hour, minute } = getVnNow(nowMs)
  return `${date}T${pad2(hour)}:${pad2(minute)}`
}

export function splitLocalValue(value) {
  const [date = '', time = ''] = String(value || '').split('T')
  const [hour = '00', minute = '00'] = time.split(':')
  return { date, hour: Number(hour), minute: Number(minute) }
}

export function joinLocalValue(date, hour, minute) {
  return `${date}T${pad2(hour)}:${pad2(minute)}`
}

// Cùng định dạng "YYYY-MM-DDTHH:mm" nên so sánh chuỗi là so sánh thời gian
export function isLocalValueInFuture(value, nowMs = Date.now()) {
  return String(value) > getVnNowLocalValue(nowMs)
}

// Giá trị ở tương lai thì kéo về đúng thời điểm hiện tại
export function clampLocalValueToNow(value, nowMs = Date.now()) {
  return isLocalValueInFuture(value, nowMs) ? getVnNowLocalValue(nowMs) : value
}

// Chuyển giá trị giờ Việt Nam sang ISO (UTC) để gửi lên API
export function localValueToIso(value) {
  const date = new Date(`${value}:00${VN_UTC_OFFSET}`)
  return Number.isNaN(date.getTime()) ? '' : date.toISOString()
}

export { pad2 }
