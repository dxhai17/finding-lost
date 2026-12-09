// Chạy: npm --prefix apps/backend test
const test = require('node:test');
const assert = require('node:assert/strict');
const { parseVnDateTime, isInFuture, CLOCK_SKEW_MS } = require('../src/utils/dateTime');

test('parseVnDateTime: chuỗi không múi giờ được hiểu là GMT+7', () => {
  assert.equal(parseVnDateTime('2026-12-09T10:30').toISOString(), '2026-12-09T03:30:00.000Z');
  assert.equal(parseVnDateTime('2026-12-09T10:30:15').toISOString(), '2026-12-09T03:30:15.000Z');
  assert.equal(parseVnDateTime('2026-12-09T10:30:15.250').toISOString(), '2026-12-09T03:30:15.250Z');
  // Qua nửa đêm giờ VN vẫn là ngày hôm trước theo UTC
  assert.equal(parseVnDateTime('2026-12-10T00:15').toISOString(), '2026-12-09T17:15:00.000Z');
});

test('parseVnDateTime: chuỗi có múi giờ giữ nguyên thời điểm', () => {
  assert.equal(parseVnDateTime('2026-12-09T03:30:00.000Z').toISOString(), '2026-12-09T03:30:00.000Z');
  assert.equal(parseVnDateTime('2026-12-09T10:30:00+07:00').toISOString(), '2026-12-09T03:30:00.000Z');
  assert.equal(parseVnDateTime('  2026-12-09T03:30:00Z  ').toISOString(), '2026-12-09T03:30:00.000Z');
});

test('parseVnDateTime: giá trị không hợp lệ trả về null', () => {
  for (const value of [undefined, null, '', '   ', 'abc', '2026-13-45T99:99', {}, [], true]) {
    assert.equal(parseVnDateTime(value), null, `giá trị ${JSON.stringify(value)}`);
  }
});

test('isInFuture: so với "bây giờ" có cho phép lệch đồng hồ', () => {
  const now = new Date('2026-12-09T03:30:00.000Z'); // 10:30 giờ VN
  assert.equal(isInFuture(new Date(now.getTime() - 1), now), false, 'quá khứ');
  assert.equal(isInFuture(now, now), false, 'đúng bây giờ');
  assert.equal(isInFuture(new Date(now.getTime() + CLOCK_SKEW_MS), now), false, 'trong biên lệch đồng hồ');
  assert.equal(isInFuture(new Date(now.getTime() + CLOCK_SKEW_MS + 1), now), true, 'vượt biên lệch đồng hồ');
  assert.equal(isInFuture(parseVnDateTime('2026-12-09T10:32'), now), true, '2 phút sau theo giờ VN');
  assert.equal(isInFuture(parseVnDateTime('2026-12-10T00:00'), now), true, 'ngày mai theo giờ VN');
});
