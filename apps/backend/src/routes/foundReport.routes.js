const express = require('express');
const { verifyToken } = require('../middlewares/auth.middleware');
const { getFoundReport } = require('../controllers/foundReport.controller');
const { confirmFoundReport, rejectFoundReport } = require('../controllers/foundReportDecision.controller');

const router = express.Router();

// Xem chi tiết báo cáo nhặt được (người mất đồ, người nhặt, Admin/Cán bộ)
router.get('/found-reports/:id', verifyToken, getFoundReport);

// Người mất đồ xác nhận đúng món: ẩn tin báo mất, báo Admin/Cán bộ và người nhặt
router.post('/found-reports/:id/confirm', verifyToken, confirmFoundReport);

// Người mất đồ báo không đúng món: báo lại cho người nhặt
router.post('/found-reports/:id/reject', verifyToken, rejectFoundReport);

module.exports = router;
