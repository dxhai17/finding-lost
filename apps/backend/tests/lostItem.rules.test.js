// Chạy: npm --prefix apps/backend test
const test = require('node:test');
const assert = require('node:assert/strict');
const { parseLostItemInput, MISSING_IMAGE_MESSAGE } = require('../src/services/lostItem.rules');
const { parsePositiveId, readRequiredText, readOptionalText } = require('../src/utils/validation');

const validBody = {
  categoryId: '2',
  title: 'Mất ví',
  description: 'Ví da màu đen',
  approximateLocation: 'Khu A',
  occurredAt: '2026-01-01T08:00',
};

test('parseLostItemInput: hợp lệ khi có ảnh', () => {
  const { value, error } = parseLostItemInput(validBody, 1);
  assert.equal(error, undefined);
  assert.equal(value.categoryId, 2);
  assert.equal(value.occurredAt.toISOString(), '2026-01-01T01:00:00.000Z');
});

test('parseLostItemInput: thiếu / sai dữ liệu', () => {
  assert.ok(parseLostItemInput({ ...validBody, categoryId: 'abc' }, 1).error, 'danh mục sai');
  assert.ok(parseLostItemInput({ ...validBody, title: '' }, 1).error, 'thiếu tiêu đề');
  assert.ok(parseLostItemInput({ ...validBody, title: 'x'.repeat(201) }, 1).error, 'tiêu đề quá dài');
  assert.ok(parseLostItemInput({ ...validBody, description: 5 }, 1).error, 'mô tả sai kiểu');
  assert.ok(parseLostItemInput({ ...validBody, approximateLocation: ' ' }, 1).error, 'thiếu khu vực');
  assert.ok(parseLostItemInput({ ...validBody, occurredAt: '2999-01-01T00:00' }, 1).error, 'thời gian tương lai');
  assert.equal(parseLostItemInput(validBody, 0).error, MISSING_IMAGE_MESSAGE, 'không có ảnh');
  assert.ok(parseLostItemInput(validBody, 6).error, 'quá 5 ảnh');
});

test('validation helpers', () => {
  assert.equal(parsePositiveId('12'), 12);
  for (const bad of ['0', '-1', '1.5', 'abc', null, undefined]) assert.equal(parsePositiveId(bad), null);
  assert.equal(readRequiredText('  hi  ', 10), 'hi');
  assert.equal(readRequiredText('', 10), null);
  assert.equal(readRequiredText('x'.repeat(11), 10), null);
  assert.equal(readOptionalText(undefined, 10), '');
  assert.equal(readOptionalText(' ok ', 10), 'ok');
  assert.equal(readOptionalText(1, 10), null);
});
