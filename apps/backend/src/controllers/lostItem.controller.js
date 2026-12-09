const pool = require('../config/db');
const withTransaction = require('../config/withTransaction');
const { removeUploadedFiles } = require('../services/storage.service');
const { parseLostItemInput } = require('../services/lostItem.rules');
const { sendSuccess, sendCaughtError, HttpError } = require('../utils/response');

const isStaffRole = (role) => role === 'ADMIN' || role === 'MODERATOR';

const insertLostItem = async (client, userId, input) => {
  const { rows } = await client.query(
    `INSERT INTO items (user_id, category_id, item_type, title, description, approximate_location,
                        occurred_at, publication_status, business_status)
     VALUES ($1, $2, 'LOST', $3, $4, $5, $6, 'APPROVED', 'OPEN')
     RETURNING id, created_at`,
    [userId, input.categoryId, input.title, input.description, input.approximateLocation, input.occurredAt.toISOString()]
  );
  return rows[0];
};

const insertItemImages = async (client, itemId, storageUrls) => {
  for (let index = 0; index < storageUrls.length; index += 1) {
    await client.query(
      `INSERT INTO item_images (item_id, storage_url, visibility, sort_order) VALUES ($1, $2, 'PUBLIC', $3)`,
      [itemId, storageUrls[index], index]
    );
  }
};

/**
 * POST /api/v1/lost-items
 * Người dùng đăng tin báo mất đồ (loại tin luôn là LOST, không cho chọn loại)
 */
const createLostItem = async (req, res) => {
  const uploadedFiles = req.uploadedFiles || [];
  try {
    if (isStaffRole(req.user.role)) {
      throw new HttpError(403, 'FORBIDDEN', 'Tài khoản Quản trị viên và Cán bộ hỗ trợ không đăng tin báo mất');
    }

    const { value, error } = parseLostItemInput(req.body, uploadedFiles.length);
    if (error) throw new HttpError(400, 'VALIDATION_ERROR', error);

    const category = await pool.query('SELECT id FROM categories WHERE id = $1 AND is_active = TRUE', [value.categoryId]);
    if (category.rows.length === 0) {
      throw new HttpError(400, 'VALIDATION_ERROR', 'Danh mục không tồn tại hoặc đã bị vô hiệu hóa');
    }

    const created = await withTransaction(async (client) => {
      const item = await insertLostItem(client, req.user.id, value);
      await insertItemImages(client, item.id, uploadedFiles.map((file) => file.storageUrl));
      return item;
    });

    return sendSuccess(res, { id: Number(created.id), itemType: 'LOST', createdAt: created.created_at }, 201);
  } catch (error) {
    removeUploadedFiles(uploadedFiles);
    return sendCaughtError(res, error, 'createLostItem', 'Không thể đăng tin báo mất');
  }
};

module.exports = {
  createLostItem,
};
