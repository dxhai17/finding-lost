// Chạy: npm --prefix apps/web test
import test from 'node:test'
import assert from 'node:assert/strict'
import {
  getVnNow,
  getVnNowLocalValue,
  splitLocalValue,
  joinLocalValue,
  isLocalValueInFuture,
  clampLocalValueToNow,
  localValueToIso,
} from './vnDateTime.js'

// 2026-12-09 17:05 UTC = 2026-12-10 00:05 giờ VN (đã sang ngày mới ở VN)
const AFTER_VN_MIDNIGHT = Date.parse('2026-12-09T17:05:00.000Z')
// 2026-12-09 03:30 UTC = 10:30 giờ VN
const VN_MORNING = Date.parse('2026-12-09T03:30:45.000Z')

test('getVnNow luôn theo GMT+7, không theo múi giờ máy', () => {
  assert.deepEqual(getVnNow(VN_MORNING), { date: '2026-12-09', hour: 10, minute: 30 })
  assert.deepEqual(getVnNow(AFTER_VN_MIDNIGHT), { date: '2026-12-10', hour: 0, minute: 5 })
  assert.equal(getVnNowLocalValue(VN_MORNING), '2026-12-09T10:30')
})

test('split / join giá trị local', () => {
  assert.deepEqual(splitLocalValue('2026-12-09T07:05'), { date: '2026-12-09', hour: 7, minute: 5 })
  assert.equal(joinLocalValue('2026-12-09', 7, 5), '2026-12-09T07:05')
  assert.deepEqual(splitLocalValue(''), { date: '', hour: 0, minute: 0 })
})

test('isLocalValueInFuture: ngày / giờ / phút tương lai', () => {
  assert.equal(isLocalValueInFuture('2026-12-09T10:30', VN_MORNING), false, 'đúng phút hiện tại')
  assert.equal(isLocalValueInFuture('2026-12-09T10:29', VN_MORNING), false, 'phút trước')
  assert.equal(isLocalValueInFuture('2026-12-08T23:59', VN_MORNING), false, 'hôm qua')
  assert.equal(isLocalValueInFuture('2026-12-09T10:31', VN_MORNING), true, 'phút sau')
  assert.equal(isLocalValueInFuture('2026-12-09T11:00', VN_MORNING), true, 'giờ sau')
  assert.equal(isLocalValueInFuture('2026-12-10T00:00', VN_MORNING), true, 'ngày mai')
  assert.equal(isLocalValueInFuture('2027-01-01T00:00', VN_MORNING), true, 'năm sau')
})

test('clampLocalValueToNow kéo giá trị tương lai về hiện tại', () => {
  assert.equal(clampLocalValueToNow('2026-12-09T23:59', VN_MORNING), '2026-12-09T10:30')
  assert.equal(clampLocalValueToNow('2026-12-09T09:00', VN_MORNING), '2026-12-09T09:00')
})

test('localValueToIso đổi giờ VN sang UTC', () => {
  assert.equal(localValueToIso('2026-12-09T10:30'), '2026-12-09T03:30:00.000Z')
  assert.equal(localValueToIso('2026-12-10T00:05'), '2026-12-09T17:05:00.000Z')
  assert.equal(localValueToIso('khong-hop-le'), '')
})
