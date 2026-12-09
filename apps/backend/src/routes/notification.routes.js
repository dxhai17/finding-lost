const express = require('express');
const { verifyToken } = require('../middlewares/auth.middleware');
const {
  getMyNotifications,
  getUnreadCount,
  markAsRead,
  markAllAsRead,
} = require('../controllers/notification.controller');

const router = express.Router();

// Thông báo của tài khoản đang đăng nhập (mọi vai trò)
router.get('/notifications', verifyToken, getMyNotifications);
router.get('/notifications/unread-count', verifyToken, getUnreadCount);
router.patch('/notifications/read-all', verifyToken, markAllAsRead);
router.patch('/notifications/:id/read', verifyToken, markAsRead);

module.exports = router;
