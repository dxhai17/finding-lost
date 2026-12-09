// Chạy: npm --prefix apps/backend test
const test = require('node:test');
const assert = require('node:assert/strict');
const {
  parseFoundReportInput,
  parseOwnerNote,
  getSubmitBlockReason,
  getViewerRelation,
  getDecisionBlockReason,
} = require('../src/services/foundReport.rules');

const owner = { id: 10, role: 'USER' };
const finder = { id: 20, role: 'USER' };
const stranger = { id: 30, role: 'USER' };
const admin = { id: 1, role: 'ADMIN' };
const moderator = { id: 2, role: 'MODERATOR' };

const openLostItem = {
  id: 5,
  user_id: 10,
  item_type: 'LOST',
  title: 'Ví da',
  publication_status: 'APPROVED',
  business_status: 'OPEN',
  deleted_at: null,
};

const validBody = { description: 'Ví da màu đen', foundLocation: 'Thư viện', foundAt: '2026-01-01T08:00' };

test('parseFoundReportInput: hợp lệ', () => {
  const { value, error } = parseFoundReportInput(validBody, 1);
  assert.equal(error, undefined);
  assert.equal(value.description, 'Ví da màu đen');
  assert.equal(value.foundAt.toISOString(), '2026-01-01T01:00:00.000Z');
});

test('parseFoundReportInput: thiếu / sai dữ liệu', () => {
  assert.ok(parseFoundReportInput({ ...validBody, description: '  ' }, 1).error, 'mô tả rỗng');
  assert.ok(parseFoundReportInput({ ...validBody, foundLocation: 'x'.repeat(201) }, 1).error, 'nơi nhặt quá dài');
  assert.ok(parseFoundReportInput({ ...validBody, foundAt: 'abc' }, 1).error, 'thời gian sai');
  assert.ok(parseFoundReportInput({ ...validBody, foundAt: '2999-01-01T00:00' }, 1).error, 'thời gian tương lai');
  assert.ok(parseFoundReportInput(validBody, 0).error, 'không có ảnh');
  assert.ok(parseFoundReportInput(validBody, 6).error, 'quá 5 ảnh');
  assert.ok(parseFoundReportInput(undefined, 1).error, 'body rỗng');
});

test('parseOwnerNote: không bắt buộc, tối đa 500 ký tự', () => {
  assert.equal(parseOwnerNote({}), '');
  assert.equal(parseOwnerNote({ note: '  Không đúng màu ' }), 'Không đúng màu');
  assert.equal(parseOwnerNote({ note: 'x'.repeat(501) }), null);
  assert.equal(parseOwnerNote({ note: 123 }), null);
});

test('getSubmitBlockReason: người khác được gửi cho tin LOST đang mở', () => {
  assert.equal(getSubmitBlockReason(openLostItem, finder), null);
});

test('getSubmitBlockReason: chặn chính người đăng tin báo mất', () => {
  const blocked = getSubmitBlockReason(openLostItem, owner);
  assert.equal(blocked.status, 403);
  assert.equal(blocked.code, 'FORBIDDEN');
});

test('getSubmitBlockReason: chặn Admin / Cán bộ', () => {
  assert.equal(getSubmitBlockReason(openLostItem, admin).status, 403);
  assert.equal(getSubmitBlockReason(openLostItem, moderator).status, 403);
});

test('getSubmitBlockReason: chặn tin không hợp lệ', () => {
  assert.equal(getSubmitBlockReason(null, finder).status, 404, 'không tồn tại');
  assert.equal(getSubmitBlockReason({ ...openLostItem, deleted_at: new Date() }, finder).status, 404, 'đã xóa');
  assert.equal(getSubmitBlockReason({ ...openLostItem, item_type: 'FOUND' }, finder).status, 400, 'tin FOUND');
  assert.equal(getSubmitBlockReason({ ...openLostItem, publication_status: 'HIDDEN' }, finder).status, 409, 'đã ẩn');
  assert.equal(getSubmitBlockReason({ ...openLostItem, business_status: 'RESOLVED' }, finder).status, 409, 'đã giải quyết');
});

test('getViewerRelation: suy ra từ dữ liệu, không từ role', () => {
  const report = { lost_owner_id: '10', finder_id: '20' };
  assert.equal(getViewerRelation(report, owner), 'OWNER');
  assert.equal(getViewerRelation(report, finder), 'FINDER');
  assert.equal(getViewerRelation(report, admin), 'STAFF');
  assert.equal(getViewerRelation(report, moderator), 'STAFF');
  assert.equal(getViewerRelation(report, stranger), null);
  assert.equal(getViewerRelation(report, null), null);
});

test('getDecisionBlockReason: chỉ chủ tin, chỉ báo cáo PENDING, chỉ tin còn mở', () => {
  const pending = { id: 7, status: 'PENDING' };
  assert.equal(getDecisionBlockReason(pending, openLostItem, owner), null);
  assert.equal(getDecisionBlockReason(null, openLostItem, owner).status, 404);
  assert.equal(getDecisionBlockReason(pending, openLostItem, finder).status, 403, 'người nhặt không tự xác nhận');
  assert.equal(getDecisionBlockReason(pending, openLostItem, admin).status, 403, 'admin không xác nhận thay');
  assert.equal(getDecisionBlockReason({ ...pending, status: 'CONFIRMED' }, openLostItem, owner).status, 409);
  assert.equal(getDecisionBlockReason({ ...pending, status: 'REJECTED' }, openLostItem, owner).status, 409);
  assert.equal(
    getDecisionBlockReason(pending, { ...openLostItem, business_status: 'RESOLVED' }, owner).status,
    409,
    'tin đã giải quyết'
  );
});
