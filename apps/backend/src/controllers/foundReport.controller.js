const pool = require('../config/db');
const withTransaction = require('../config/withTransaction');
const { removeUploadedFiles } = require('../services/storage.service');
const reports = require('../services/foundReport.service');
const {
  REPORT_STATUS,
  VIEWER_RELATION,
  parseFoundReportInput,
  getSubmitBlockReason,
  getViewerRelation,
} = require('../services/foundReport.rules');
const { NOTIFICATION_TYPES, createNotification } = require('../services/notification.service');
const { parsePositiveId } = require('../utils/validation');
const { sendSuccess, sendError, sendCaughtError, HttpError } = require('../utils/response');

const PG_UNIQUE_VIOLATION = '23505';

const formatPerson = (name, email, phone, studentId) => ({ fullName: name, email, phone, studentId });

// Liên hệ của người nhặt chỉ hiện cho chủ đồ và cán bộ; liên hệ của chủ đồ chỉ hiện cho người nhặt
// sau khi chủ đồ đã xác nhận đúng món (để hai bên hẹn bàn giao).
const formatReportDetail = (row, relation, images, lostItemImages) => ({
  id: Number(row.id),
  status: row.status,
  description: row.description,
  foundLocation: row.found_location,
  foundAt: row.found_at,
  ownerNote: row.owner_note,
  respondedAt: row.responded_at,
  createdAt: row.created_at,
  images,
  viewerRelation: relation,
  canRespond:
    relation === VIEWER_RELATION.OWNER && row.status === REPORT_STATUS.PENDING && row.item_business_status === 'OPEN',
  finder: formatPerson(row.finder_name, row.finder_email, row.finder_phone, row.finder_student_id),
  owner:
    relation !== VIEWER_RELATION.FINDER || row.status === REPORT_STATUS.CONFIRMED
      ? formatPerson(row.owner_name, row.owner_email, row.owner_phone, null)
      : { fullName: row.owner_name },
  lostItem: {
    id: Number(row.lost_item_id),
    title: row.item_title,
    description: row.item_description,
    approximateLocation: row.item_location,
    occurredAt: row.item_occurred_at,
    categoryName: row.category_name,
    publicationStatus: row.item_publication_status,
    businessStatus: row.item_business_status,
    images: lostItemImages,
  },
});

/**
 * POST /api/v1/lost-items/:id/found-reports
 * Người nhặt được đồ gửi minh chứng (mô tả + ảnh) cho một tin báo mất của người khác
 */
const createFoundReport = async (req, res) => {
  const uploadedFiles = req.uploadedFiles || [];
  try {
    const lostItemId = parsePositiveId(req.params.id);
    if (!lostItemId) throw new HttpError(400, 'VALIDATION_ERROR', 'ID tin báo mất không hợp lệ');

    const { value, error } = parseFoundReportInput(req.body, uploadedFiles.length);
    if (error) throw new HttpError(400, 'VALIDATION_ERROR', error);

    const created = await withTransaction(async (client) => {
      const lostItem = await reports.findLostItem(client, lostItemId, { forUpdate: true });
      const blocked = getSubmitBlockReason(lostItem, req.user);
      if (blocked) throw new HttpError(blocked.status, blocked.code, blocked.message);

      const report = await reports.insertReport(client, { ...value, lostItemId, finderId: req.user.id });
      await reports.insertReportImages(client, report.id, uploadedFiles.map((file) => file.storageUrl));
      await createNotification(client, {
        recipientId: lostItem.user_id,
        type: NOTIFICATION_TYPES.FOUND_REPORT_SUBMITTED,
        title: 'Có người báo nhặt được đồ của bạn',
        message: `${req.user.fullName} đã gửi minh chứng nhặt được món đồ trong tin "${lostItem.title}". Hãy xem và xác nhận.`,
        link: `/found-reports/${report.id}`,
      });
      return report;
    });

    return sendSuccess(res, { id: Number(created.id), status: created.status, createdAt: created.created_at }, 201);
  } catch (error) {
    removeUploadedFiles(uploadedFiles);
    if (error.code === PG_UNIQUE_VIOLATION) {
      return sendError(res, 409, 'STATE_CONFLICT', 'Bạn đã gửi một báo cáo đang chờ xác nhận cho tin này');
    }
    return sendCaughtError(res, error, 'createFoundReport', 'Không thể gửi báo cáo nhặt được đồ');
  }
};

/**
 * GET /api/v1/found-reports/:id
 * Xem chi tiết báo cáo: chỉ người mất đồ, người nhặt được và Admin/Cán bộ
 */
const getFoundReport = async (req, res) => {
  try {
    const reportId = parsePositiveId(req.params.id);
    if (!reportId) return sendError(res, 400, 'VALIDATION_ERROR', 'ID báo cáo không hợp lệ');

    const row = await reports.findReportDetail(pool, reportId);
    if (!row) return sendError(res, 404, 'FOUND_REPORT_NOT_FOUND', 'Không tìm thấy báo cáo nhặt được đồ');

    const relation = getViewerRelation(row, req.user);
    if (!relation) return sendError(res, 403, 'FORBIDDEN', 'Bạn không có quyền xem báo cáo này');

    const [images, lostItemImages] = await Promise.all([
      reports.findReportImages(pool, reportId),
      reports.findLostItemImages(pool, row.lost_item_id),
    ]);
    return sendSuccess(res, formatReportDetail(row, relation, images, lostItemImages));
  } catch (error) {
    return sendCaughtError(res, error, 'getFoundReport', 'Không thể tải báo cáo nhặt được đồ');
  }
};

module.exports = {
  createFoundReport,
  getFoundReport,
};
