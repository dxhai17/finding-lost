// Kiểm tra dữ liệu form đăng tin báo mất đồ. Hàm thuần để dễ kiểm thử.
const { parseVnDateTime, isInFuture } = require('../utils/dateTime');
const { parsePositiveId, readRequiredText } = require('../utils/validation');

const MAX_IMAGES = 5;
const MISSING_IMAGE_MESSAGE = 'Vui lòng tải lên ít nhất 1 ảnh món đồ bị mất';

// Trả { value } hoặc { error }
const parseLostItemInput = (body = {}, imageCount = 0) => {
  const categoryId = parsePositiveId(body.categoryId);
  if (!categoryId) return { error: 'Vui lòng chọn danh mục món đồ' };

  const title = readRequiredText(body.title, 200);
  if (!title) return { error: 'Vui lòng nhập tiêu đề (tối đa 200 ký tự)' };

  const description = readRequiredText(body.description, 3000);
  if (!description) return { error: 'Vui lòng mô tả món đồ bị mất (tối đa 3000 ký tự)' };

  const approximateLocation = readRequiredText(body.approximateLocation, 200);
  if (!approximateLocation) return { error: 'Vui lòng nhập khu vực bị mất (tối đa 200 ký tự)' };

  const occurredAt = parseVnDateTime(body.occurredAt);
  if (!occurredAt) return { error: 'Thời gian bị mất không hợp lệ' };
  if (isInFuture(occurredAt)) return { error: 'Thời gian bị mất không được vượt quá ngày giờ hiện tại (GMT+7)' };

  if (imageCount < 1) return { error: MISSING_IMAGE_MESSAGE };
  if (imageCount > MAX_IMAGES) return { error: `Chỉ được tải lên tối đa ${MAX_IMAGES} ảnh` };

  return { value: { categoryId, title, description, approximateLocation, occurredAt } };
};

module.exports = {
  MAX_IMAGES,
  MISSING_IMAGE_MESSAGE,
  parseLostItemInput,
};
