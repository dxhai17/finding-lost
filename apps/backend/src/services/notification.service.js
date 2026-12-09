// Tạo thông báo trong hệ thống. Nhận `db` là pool hoặc client của transaction đang chạy,
// để thông báo được ghi cùng transaction với thao tác nghiệp vụ.

const NOTIFICATION_TYPES = Object.freeze({
  FOUND_REPORT_SUBMITTED: 'FOUND_REPORT_SUBMITTED', // gửi người mất đồ: có người báo nhặt được
  FOUND_REPORT_CONFIRMED: 'FOUND_REPORT_CONFIRMED', // gửi người nhặt: chủ đồ xác nhận đúng
  FOUND_REPORT_REJECTED: 'FOUND_REPORT_REJECTED', // gửi người nhặt: chủ đồ báo không đúng món
  LOST_ITEM_RESOLVED: 'LOST_ITEM_RESOLVED', // gửi Admin/Cán bộ: tin báo mất đã được ẩn
});

const createNotification = async (db, { recipientId, type, title, message, link = null }) => {
  await db.query(
    `INSERT INTO notifications (recipient_id, type, title, message, link)
     VALUES ($1, $2, $3, $4, $5)`,
    [recipientId, type, title, message, link]
  );
};

// Gửi cùng một thông báo cho mọi tài khoản ADMIN và MODERATOR đang hoạt động
const notifyStaff = async (db, { type, title, message, link = null }) => {
  await db.query(
    `INSERT INTO notifications (recipient_id, type, title, message, link)
     SELECT id, $1, $2, $3, $4
     FROM users
     WHERE role IN ('ADMIN', 'MODERATOR') AND status = 'ACTIVE'`,
    [type, title, message, link]
  );
};

module.exports = {
  NOTIFICATION_TYPES,
  createNotification,
  notifyStaff,
};
