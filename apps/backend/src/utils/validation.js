// Kiểm tra dữ liệu đầu vào dùng chung. Hàm thuần, không phụ thuộc Express hay DB.

// ID trên URL / body: số nguyên dương, sai thì trả null
const parsePositiveId = (value) => {
  const id = Number(value);
  return Number.isInteger(id) && id > 0 ? id : null;
};

// Chuỗi bắt buộc: phải là string, đã trim, không rỗng, không quá maxLength. Sai thì trả null
const readRequiredText = (value, maxLength) => {
  if (typeof value !== 'string') return null;
  const text = value.trim();
  if (!text || text.length > maxLength) return null;
  return text;
};

// Chuỗi không bắt buộc: trả '' nếu không có, null nếu sai kiểu hoặc quá dài
const readOptionalText = (value, maxLength) => {
  if (value === undefined || value === null) return '';
  if (typeof value !== 'string') return null;
  const text = value.trim();
  return text.length > maxLength ? null : text;
};

module.exports = {
  parsePositiveId,
  readRequiredText,
  readOptionalText,
};
