// Quy tắc nghiệp vụ của báo cáo nhặt được đồ. Hàm thuần (không đụng DB) để dễ kiểm thử.
// Mọi tài khoản USER đều có thể vừa là người mất đồ (với tin mình đăng), vừa là người nhặt được
// (với tin người khác đăng). Vai trò trong một báo cáo được suy ra từ dữ liệu, không phải từ role.
const { parseVnDateTime, isInFuture } = require('../utils/dateTime');
const { readRequiredText, readOptionalText } = require('../utils/validation');

const REPORT_STATUS = Object.freeze({
  PENDING: 'PENDING',
  CONFIRMED: 'CONFIRMED',
  REJECTED: 'REJECTED',
});

const VIEWER_RELATION = Object.freeze({
  OWNER: 'OWNER', // người đăng tin báo mất
  FINDER: 'FINDER', // người gửi báo cáo nhặt được
  STAFF: 'STAFF', // Admin / Cán bộ hỗ trợ
});

const MAX_IMAGES = 5;

const block = (status, code, message) => ({ status, code, message });
const isStaffRole = (role) => role === 'ADMIN' || role === 'MODERATOR';
const sameId = (a, b) => Number(a) === Number(b);

// Đọc và kiểm tra dữ liệu form báo nhặt được. Trả { value } hoặc { error }
const parseFoundReportInput = (body = {}, imageCount = 0) => {
  const description = readRequiredText(body.description, 2000);
  if (!description) return { error: 'Vui lòng mô tả món đồ bạn nhặt được (tối đa 2000 ký tự)' };

  const foundLocation = readRequiredText(body.foundLocation, 200);
  if (!foundLocation) return { error: 'Vui lòng nhập nơi nhặt được (tối đa 200 ký tự)' };

  const foundAt = parseVnDateTime(body.foundAt);
  if (!foundAt) return { error: 'Thời gian nhặt được không hợp lệ' };
  if (isInFuture(foundAt)) return { error: 'Thời gian nhặt được không được vượt quá ngày giờ hiện tại (GMT+7)' };

  if (imageCount < 1) return { error: 'Vui lòng tải lên ít nhất 1 ảnh minh chứng món đồ nhặt được' };
  if (imageCount > MAX_IMAGES) return { error: `Chỉ được tải lên tối đa ${MAX_IMAGES} ảnh` };

  return { value: { description, foundLocation, foundAt } };
};

// Ghi chú khi xác nhận / từ chối (không bắt buộc)
const parseOwnerNote = (body = {}) => readOptionalText(body.note, 500);

// Lý do không được gửi báo nhặt được cho tin này; null nếu được phép
const getSubmitBlockReason = (lostItem, user) => {
  if (!lostItem || lostItem.deleted_at) return block(404, 'ITEM_NOT_FOUND', 'Không tìm thấy tin báo mất');
  if (isStaffRole(user.role)) {
    return block(403, 'FORBIDDEN', 'Tài khoản Quản trị viên và Cán bộ hỗ trợ không gửi báo nhặt được đồ');
  }
  if (lostItem.item_type !== 'LOST') {
    return block(400, 'VALIDATION_ERROR', 'Chỉ có thể gửi báo nhặt được cho tin báo mất đồ');
  }
  if (sameId(lostItem.user_id, user.id)) {
    return block(403, 'FORBIDDEN', 'Bạn không thể báo nhặt được món đồ do chính mình đăng tin báo mất');
  }
  if (lostItem.publication_status !== 'APPROVED') {
    return block(409, 'STATE_CONFLICT', 'Tin báo mất này không còn hiển thị công khai');
  }
  if (lostItem.business_status !== 'OPEN') {
    return block(409, 'STATE_CONFLICT', 'Tin báo mất này đã được giải quyết');
  }
  return null;
};

// Quan hệ của người đang xem với báo cáo (null = không được xem)
const getViewerRelation = (report, user) => {
  if (!report || !user) return null;
  if (sameId(report.lost_owner_id, user.id)) return VIEWER_RELATION.OWNER;
  if (sameId(report.finder_id, user.id)) return VIEWER_RELATION.FINDER;
  if (isStaffRole(user.role)) return VIEWER_RELATION.STAFF;
  return null;
};

// Lý do người mất đồ không được xác nhận / từ chối báo cáo; null nếu được phép
const getDecisionBlockReason = (report, lostItem, user) => {
  if (!report) return block(404, 'FOUND_REPORT_NOT_FOUND', 'Không tìm thấy báo cáo nhặt được đồ');
  if (!lostItem || !sameId(lostItem.user_id, user.id)) {
    return block(403, 'FORBIDDEN', 'Chỉ người đăng tin báo mất mới được xác nhận báo cáo này');
  }
  if (report.status !== REPORT_STATUS.PENDING) {
    return block(409, 'STATE_CONFLICT', 'Báo cáo này đã được xử lý trước đó');
  }
  if (lostItem.deleted_at || lostItem.business_status !== 'OPEN') {
    return block(409, 'STATE_CONFLICT', 'Tin báo mất đã được giải quyết hoặc không còn tồn tại');
  }
  return null;
};

module.exports = {
  REPORT_STATUS,
  VIEWER_RELATION,
  MAX_IMAGES,
  parseFoundReportInput,
  parseOwnerNote,
  getSubmitBlockReason,
  getViewerRelation,
  getDecisionBlockReason,
};
