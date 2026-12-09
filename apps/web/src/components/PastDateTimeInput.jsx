import { useEffect, useState } from 'react'
import {
  getVnNow,
  splitLocalValue,
  joinLocalValue,
  clampLocalValueToNow,
  pad2,
} from '../utils/vnDateTime'

const HOURS = Array.from({ length: 24 }, (_, i) => i)
const MINUTES = Array.from({ length: 60 }, (_, i) => i)

const fieldStyle = {
  padding: '10px 12px',
  borderRadius: 10,
  border: '1px solid #CBD5E1',
  fontSize: 14,
  background: '#FFFFFF',
}

/**
 * Ô chọn ngày + giờ + phút chỉ cho phép thời điểm trong quá khứ hoặc hiện tại (GMT+7).
 * - Lịch: các ngày sau hôm nay bị khóa (max).
 * - Giờ / phút: nếu chọn hôm nay thì các giờ, phút sau thời điểm hiện tại bị disable.
 * value / onChange dùng định dạng "YYYY-MM-DDTHH:mm" theo giờ Việt Nam.
 */
export default function PastDateTimeInput({ value, onChange, id, required = false }) {
  const [nowMs, setNowMs] = useState(() => Date.now())

  // Cập nhật mốc "bây giờ" định kỳ để các phút vừa trôi qua được mở khóa
  useEffect(() => {
    const timer = setInterval(() => setNowMs(Date.now()), 30 * 1000)
    return () => clearInterval(timer)
  }, [])

  const now = getVnNow(nowMs)
  const { date, hour, minute } = splitLocalValue(value)
  const isToday = date === now.date

  const emit = (nextDate, nextHour, nextMinute) => {
    onChange(clampLocalValueToNow(joinLocalValue(nextDate, nextHour, nextMinute), Date.now()))
  }

  const handleDateChange = (e) => {
    const nextDate = e.target.value
    if (!nextDate) return
    // Gõ tay ngày tương lai thì kéo về hôm nay
    emit(nextDate > now.date ? now.date : nextDate, hour, minute)
  }

  // Mở danh sách giờ / phút thì lấy lại mốc hiện tại, để phút vừa trôi qua không còn bị khóa
  const refreshNow = () => setNowMs(Date.now())

  const isHourDisabled = (h) => isToday && h > now.hour
  const isMinuteDisabled = (m) => isToday && hour === now.hour && m > now.minute

  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
      <input
        id={id}
        type="date"
        required={required}
        max={now.date}
        value={date}
        onChange={handleDateChange}
        aria-label="Ngày xảy ra"
        style={{ ...fieldStyle, flex: '1 1 auto', minWidth: 0 }}
      />
      <select
        required={required}
        value={hour}
        onChange={(e) => emit(date, Number(e.target.value), minute)}
        onFocus={refreshNow}
        onMouseDown={refreshNow}
        aria-label="Giờ"
        title="Giờ"
        style={{ ...fieldStyle, flex: '0 0 auto', padding: '10px 6px' }}
      >
        {HOURS.map((h) => (
          <option key={h} value={h} disabled={isHourDisabled(h)}>
            {pad2(h)}
          </option>
        ))}
      </select>
      <span style={{ fontWeight: 700, color: '#64748B' }}>:</span>
      <select
        required={required}
        value={minute}
        onChange={(e) => emit(date, hour, Number(e.target.value))}
        onFocus={refreshNow}
        onMouseDown={refreshNow}
        aria-label="Phút"
        title="Phút"
        style={{ ...fieldStyle, flex: '0 0 auto', padding: '10px 6px' }}
      >
        {MINUTES.map((m) => (
          <option key={m} value={m} disabled={isMinuteDisabled(m)}>
            {pad2(m)}
          </option>
        ))}
      </select>
    </div>
  )
}
