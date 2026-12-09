const express = require('express');
const { verifyToken } = require('../middlewares/auth.middleware');
const { handleItemImageUpload, handleFoundReportImageUpload } = require('../middlewares/upload.middleware');
const { createLostItem } = require('../controllers/lostItem.controller');
const { createFoundReport } = require('../controllers/foundReport.controller');

const router = express.Router();

// Đăng tin báo mất đồ (mọi tài khoản USER; Admin/Cán bộ bị chặn trong controller)
router.post('/lost-items', verifyToken, handleItemImageUpload, createLostItem);

// Gửi minh chứng nhặt được cho tin báo mất của người khác (không gửi được cho tin của chính mình)
router.post('/lost-items/:id/found-reports', verifyToken, handleFoundReportImageUpload, createFoundReport);

module.exports = router;
