// Xử lý thời gian theo giờ Việt Nam (GMT+7). Hàm thuần, không phụ thuộc Express hay DB.

const VN_UTC_OFFSET = '+07:00';

// Cho phép lệch đồng hồ nhỏ giữa máy người dùng và server (vd. chọn đúng phút hiện tại rồi bấm gửi)
const CLOCK_SKEW_MS = 60 * 1000;

// "2026-12-09T10:30" hoặc "2026-12-09T10:30:15(.123)" không kèm múi giờ
const LOCAL_DATETIME_PATTERN = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d{1,3})?)?$/;

/**
 * Chuyển giá trị ngày giờ từ request thành Date.
 * Chuỗi không kèm múi giờ được hiểu là giờ Việt Nam (GMT+7), không phụ thuộc múi giờ của server.
 * Trả về null nếu không hợp lệ.
 */
const parseVnDateTime = (value) => {
  if (value === undefined || value === null) return null;
  if (typeof value !== 'string' && typeof value !== 'number') return null;

  let input = value;
  if (typeof value === 'string') {
    input = value.trim();
    if (!input) return null;
    if (LOCAL_DATETIME_PATTERN.test(input)) input = `${input}${VN_UTC_OFFSET}`;
  }

  const date = new Date(input);
  return Number.isNaN(date.getTime()) ? null : date;
};

// Thời điểm có nằm sau "bây giờ" không (đã tính sai lệch đồng hồ cho phép)
const isInFuture = (date, now = new Date()) => date.getTime() > now.getTime() + CLOCK_SKEW_MS;

module.exports = {
  VN_UTC_OFFSET,
  CLOCK_SKEW_MS,
  parseVnDateTime,
  isInFuture,
};
