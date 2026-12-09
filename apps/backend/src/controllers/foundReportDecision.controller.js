// Người mất đồ trả lời báo cáo nhặt được: xác nhận đúng món (ẩn tin) hoặc từ chối
const withTransaction = require('../config/withTransaction');
const reports = require('../services/foundReport.service');
const { REPORT_STATUS, parseOwnerNote, getDecisionBlockReason } = require('../services/foundReport.rules');
const { NOTIFICATION_TYPES, createNotification, notifyStaff } = require('../services/notification.service');
const { parsePositiveId } = require('../utils/validation');
const { sendSuccess, sendCaughtError, HttpError } = require('../utils/response');

const AUTO_REJECT_NOTE = 'Chủ đồ đã xác nhận một báo cáo khác cho tin này';

// Đọc input chung, khóa báo cáo + tin báo mất và kiểm tra quyền trả lời
const lockReportForDecision = async (client, req) => {
  const reportId = parsePositiveId(req.params.id);
  if (!reportId) throw new HttpError(400, 'VALIDATION_ERROR', 'ID báo cáo không hợp lệ');

  const note = parseOwnerNote(req.body);
  if (note === null) throw new HttpError(400, 'VALIDATION_ERROR', 'Ghi chú tối đa 500 ký tự');

  const report = await reports.findReport(client, reportId, { forUpdate: true });
  const lostItem = report ? await reports.findLostItem(client, report.lost_item_id, { forUpdate: true }) : null;
  const blocked = getDecisionBlockReason(report, lostItem, req.user);
  if (blocked) throw new HttpError(blocked.status, blocked.code, blocked.message);

  return { report, lostItem, note };
};

const notifyAutoRejectedFinders = async (client, rejectedRows, lostItem) => {
  for (const row of rejectedRows) {
    await createNotification(client, {
      recipientId: row.finder_id,
      type: NOTIFICATION_TYPES.FOUND_REPORT_REJECTED,
      title: 'Báo cáo nhặt được đồ không được chọn',
      message: `Chủ đồ đã xác nhận một báo cáo khác cho tin "${lostItem.title}". Cảm ơn bạn đã hỗ trợ.`,
      link: `/found-reports/${row.id}`,
    });
  }
};

/**
 * POST /api/v1/found-reports/:id/confirm
 * Chủ đồ xác nhận đúng món: ẩn tin báo mất, báo người nhặt và Admin/Cán bộ
 */
const confirmFoundReport = async (req, res) => {
  try {
    const result = await withTransaction(async (client) => {
      const { report, lostItem, note } = await lockReportForDecision(client, req);

      await reports.updateReportStatus(client, report.id, REPORT_STATUS.CONFIRMED, note);
      await reports.hideResolvedLostItem(client, lostItem.id);
      const autoRejected = await reports.rejectOtherPendingReports(client, lostItem.id, report.id, AUTO_REJECT_NOTE);

      await createNotification(client, {
        recipientId: report.finder_id,
        type: NOTIFICATION_TYPES.FOUND_REPORT_CONFIRMED,
        title: 'Chủ đồ đã xác nhận đúng món đồ',
        message: `${req.user.fullName} xác nhận món đồ bạn nhặt được đúng là đồ trong tin "${lostItem.title}". Hãy liên hệ để bàn giao.`,
        link: `/found-reports/${report.id}`,
      });
      await notifyAutoRejectedFinders(client, autoRejected, lostItem);
      await notifyStaff(client, {
        type: NOTIFICATION_TYPES.LOST_ITEM_RESOLVED,
        title: 'Tin báo mất đã được ẩn',
        message: `Tin #${lostItem.id} "${lostItem.title}" đã được chủ đồ ẩn vì đã có người nhặt được đúng món.`,
        link: `/items/${lostItem.id}`,
      });
      await reports.writeAuditLog(client, {
        actorId: req.user.id,
        action: 'CONFIRM_FOUND_REPORT',
        targetId: lostItem.id,
        details: `Xác nhận báo cáo nhặt được #${report.id}, ẩn tin báo mất #${lostItem.id}`,
        ip: req.ip,
      });
      return { id: Number(report.id), status: REPORT_STATUS.CONFIRMED, lostItemId: Number(lostItem.id) };
    });

    return sendSuccess(res, result);
  } catch (error) {
    return sendCaughtError(res, error, 'confirmFoundReport', 'Không thể xác nhận báo cáo nhặt được đồ');
  }
};

/**
 * POST /api/v1/found-reports/:id/reject
 * Chủ đồ báo không đúng món: báo lại cho người nhặt, tin báo mất vẫn hiển thị
 */
const rejectFoundReport = async (req, res) => {
  try {
    const result = await withTransaction(async (client) => {
      const { report, lostItem, note } = await lockReportForDecision(client, req);

      await reports.updateReportStatus(client, report.id, REPORT_STATUS.REJECTED, note);
      await createNotification(client, {
        recipientId: report.finder_id,
        type: NOTIFICATION_TYPES.FOUND_REPORT_REJECTED,
        title: 'Món đồ không đúng món đã mất',
        message: `Chủ tin "${lostItem.title}" cho biết món đồ bạn nhặt được không phải món họ đã mất.${note ? ` Ghi chú: ${note}` : ''}`,
        link: `/found-reports/${report.id}`,
      });
      await reports.writeAuditLog(client, {
        actorId: req.user.id,
        action: 'REJECT_FOUND_REPORT',
        targetId: lostItem.id,
        details: `Từ chối báo cáo nhặt được #${report.id} của tin báo mất #${lostItem.id}`,
        ip: req.ip,
      });
      return { id: Number(report.id), status: REPORT_STATUS.REJECTED, lostItemId: Number(lostItem.id) };
    });

    return sendSuccess(res, result);
  } catch (error) {
    return sendCaughtError(res, error, 'rejectFoundReport', 'Không thể từ chối báo cáo nhặt được đồ');
  }
};

module.exports = {
  confirmFoundReport,
  rejectFoundReport,
};
