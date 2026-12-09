const pool = require('../config/db');
const { parsePositiveId } = require('../utils/validation');
const { sendSuccess, sendError, sendCaughtError } = require('../utils/response');

const MAX_LIST_SIZE = 50;

const formatNotificationRow = (row) => ({
  id: Number(row.id),
  type: row.type,
  title: row.title,
  message: row.message,
  link: row.link,
  isRead: row.is_read,
  readAt: row.read_at,
  createdAt: row.created_at,
});

const countUnread = async (userId) => {
  const { rows } = await pool.query(
    'SELECT COUNT(*)::int AS total FROM notifications WHERE recipient_id = $1 AND is_read = FALSE',
    [userId]
  );
  return rows[0].total;
};

/**
 * GET /api/v1/notifications
 * Danh sách thông báo mới nhất của tài khoản đang đăng nhập (mọi vai trò)
 */
const getMyNotifications = async (req, res) => {
  try {
    const { rows } = await pool.query(
      `SELECT id, type, title, message, link, is_read, read_at, created_at
       FROM notifications WHERE recipient_id = $1
       ORDER BY created_at DESC, id DESC LIMIT $2`,
      [req.user.id, MAX_LIST_SIZE]
    );
    const unreadCount = await countUnread(req.user.id);
    return sendSuccess(res, { items: rows.map(formatNotificationRow), unreadCount });
  } catch (error) {
    return sendCaughtError(res, error, 'getMyNotifications', 'Không thể tải thông báo');
  }
};

/**
 * GET /api/v1/notifications/unread-count
 * Số thông báo chưa đọc (hiển thị trên chuông)
 */
const getUnreadCount = async (req, res) => {
  try {
    return sendSuccess(res, { unreadCount: await countUnread(req.user.id) });
  } catch (error) {
    return sendCaughtError(res, error, 'getUnreadCount', 'Không thể tải số thông báo chưa đọc');
  }
};

/**
 * PATCH /api/v1/notifications/:id/read
 * Đánh dấu một thông báo của chính mình là đã đọc
 */
const markAsRead = async (req, res) => {
  try {
    const notificationId = parsePositiveId(req.params.id);
    if (!notificationId) return sendError(res, 400, 'VALIDATION_ERROR', 'ID thông báo không hợp lệ');

    const { rows } = await pool.query(
      `UPDATE notifications SET is_read = TRUE, read_at = COALESCE(read_at, NOW())
       WHERE id = $1 AND recipient_id = $2
       RETURNING id, type, title, message, link, is_read, read_at, created_at`,
      [notificationId, req.user.id]
    );
    if (rows.length === 0) return sendError(res, 404, 'NOTIFICATION_NOT_FOUND', 'Không tìm thấy thông báo');
    return sendSuccess(res, formatNotificationRow(rows[0]));
  } catch (error) {
    return sendCaughtError(res, error, 'markAsRead', 'Không thể cập nhật thông báo');
  }
};

/**
 * PATCH /api/v1/notifications/read-all
 * Đánh dấu tất cả thông báo của chính mình là đã đọc
 */
const markAllAsRead = async (req, res) => {
  try {
    const { rowCount } = await pool.query(
      `UPDATE notifications SET is_read = TRUE, read_at = NOW()
       WHERE recipient_id = $1 AND is_read = FALSE`,
      [req.user.id]
    );
    return sendSuccess(res, { updated: rowCount });
  } catch (error) {
    return sendCaughtError(res, error, 'markAllAsRead', 'Không thể cập nhật thông báo');
  }
};

module.exports = {
  getMyNotifications,
  getUnreadCount,
  markAsRead,
  markAllAsRead,
};
