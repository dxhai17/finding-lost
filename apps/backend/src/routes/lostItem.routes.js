const express = require('express');
const { verifyToken } = require('../middlewares/auth.middleware');
const { handleItemImageUpload } = require('../middlewares/upload.middleware');
const { createLostItem } = require('../controllers/lostItem.controller');

const router = express.Router();

// Đăng tin báo mất đồ (mọi tài khoản USER; Admin/Cán bộ bị chặn trong controller)
router.post('/lost-items', verifyToken, handleItemImageUpload, createLostItem);

module.exports = router;
