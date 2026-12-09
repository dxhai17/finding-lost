// Truy vấn DB cho báo cáo nhặt được đồ. Nhận `db` là pool hoặc client của transaction.

const findLostItem = async (db, itemId, { forUpdate = false } = {}) => {
  const { rows } = await db.query(
    `SELECT id, user_id, item_type, title, publication_status, business_status, deleted_at
     FROM items WHERE id = $1 ${forUpdate ? 'FOR UPDATE' : ''}`,
    [itemId]
  );
  return rows[0] || null;
};

const findReport = async (db, reportId, { forUpdate = false } = {}) => {
  const { rows } = await db.query(
    `SELECT id, lost_item_id, finder_id, status FROM found_reports WHERE id = $1 ${forUpdate ? 'FOR UPDATE' : ''}`,
    [reportId]
  );
  return rows[0] || null;
};

const insertReport = async (db, { lostItemId, finderId, description, foundLocation, foundAt }) => {
  const { rows } = await db.query(
    `INSERT INTO found_reports (lost_item_id, finder_id, description, found_location, found_at)
     VALUES ($1, $2, $3, $4, $5)
     RETURNING id, status, created_at`,
    [lostItemId, finderId, description, foundLocation, foundAt.toISOString()]
  );
  return rows[0];
};

const insertReportImages = async (db, reportId, storageUrls) => {
  for (let index = 0; index < storageUrls.length; index += 1) {
    await db.query(
      'INSERT INTO found_report_images (found_report_id, storage_url, sort_order) VALUES ($1, $2, $3)',
      [reportId, storageUrls[index], index]
    );
  }
};

const updateReportStatus = async (db, reportId, status, ownerNote) => {
  await db.query(
    `UPDATE found_reports SET status = $2, owner_note = $3, responded_at = NOW() WHERE id = $1`,
    [reportId, status, ownerNote || null]
  );
};

// Khi chủ đồ đã xác nhận một báo cáo, các báo cáo khác đang chờ của cùng tin bị từ chối tự động
const rejectOtherPendingReports = async (db, lostItemId, keepReportId, note) => {
  const { rows } = await db.query(
    `UPDATE found_reports
     SET status = 'REJECTED', owner_note = $3, responded_at = NOW()
     WHERE lost_item_id = $1 AND id <> $2 AND status = 'PENDING'
     RETURNING id, finder_id`,
    [lostItemId, keepReportId, note]
  );
  return rows;
};

// Ẩn tin báo mất khỏi danh sách công khai và đánh dấu đã tìm lại được đồ
const hideResolvedLostItem = async (db, lostItemId) => {
  await db.query(
    `UPDATE items SET publication_status = 'HIDDEN', business_status = 'RESOLVED' WHERE id = $1`,
    [lostItemId]
  );
};

const writeAuditLog = async (db, { actorId, action, targetId, details, ip }) => {
  await db.query(
    `INSERT INTO audit_logs (actor_id, action, target_type, target_id, details, ip_address)
     VALUES ($1, $2, 'ITEM', $3, $4, $5)`,
    [actorId, action, targetId, details, ip || null]
  );
};

// Báo cáo kèm thông tin tin báo mất, người mất đồ và người nhặt được
const findReportDetail = async (db, reportId) => {
  const { rows } = await db.query(
    `SELECT r.*,
            i.user_id AS lost_owner_id, i.title AS item_title, i.description AS item_description,
            i.approximate_location AS item_location, i.occurred_at AS item_occurred_at,
            i.publication_status AS item_publication_status, i.business_status AS item_business_status,
            c.name AS category_name,
            owner.full_name AS owner_name, owner.email AS owner_email, owner.phone AS owner_phone,
            finder.full_name AS finder_name, finder.email AS finder_email,
            finder.phone AS finder_phone, finder.student_id AS finder_student_id
     FROM found_reports r
     INNER JOIN items i ON i.id = r.lost_item_id
     INNER JOIN categories c ON c.id = i.category_id
     INNER JOIN users owner ON owner.id = i.user_id
     INNER JOIN users finder ON finder.id = r.finder_id
     WHERE r.id = $1`,
    [reportId]
  );
  return rows[0] || null;
};

const findReportImages = async (db, reportId) => {
  const { rows } = await db.query(
    'SELECT id, storage_url FROM found_report_images WHERE found_report_id = $1 ORDER BY sort_order, id',
    [reportId]
  );
  return rows.map((row) => ({ id: Number(row.id), storageUrl: row.storage_url }));
};

const findLostItemImages = async (db, itemId) => {
  const { rows } = await db.query(
    `SELECT id, storage_url FROM item_images
     WHERE item_id = $1 AND visibility = 'PUBLIC' ORDER BY sort_order, id`,
    [itemId]
  );
  return rows.map((row) => ({ id: Number(row.id), storageUrl: row.storage_url }));
};

module.exports = {
  findLostItem,
  findReport,
  insertReport,
  insertReportImages,
  updateReportStatus,
  rejectOtherPendingReports,
  hideResolvedLostItem,
  writeAuditLog,
  findReportDetail,
  findReportImages,
  findLostItemImages,
};
