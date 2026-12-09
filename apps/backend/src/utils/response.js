// Envelope chuẩn của API: { success: true, data } | { success: false, error: { code, message } }

const sendSuccess = (res, data, status = 200) => res.status(status).json({ success: true, data });

const sendError = (res, status, code, message) =>
  res.status(status).json({ success: false, error: { code, message } });

// Lỗi nghiệp vụ ném ra từ service, controller bắt lại và trả đúng HTTP status
class HttpError extends Error {
  constructor(status, code, message) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

// Dùng trong catch của controller: HttpError trả đúng mã lỗi, lỗi khác ghi log và trả 500
const sendCaughtError = (res, error, label, fallbackMessage) => {
  if (error instanceof HttpError) return sendError(res, error.status, error.code, error.message);
  console.error(`${label} error:`, error);
  return sendError(res, 500, 'INTERNAL_ERROR', fallbackMessage);
};

module.exports = {
  sendSuccess,
  sendError,
  sendCaughtError,
  HttpError,
};
