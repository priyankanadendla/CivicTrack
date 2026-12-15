'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const calendar = require('../lib/service-calendar');

const options = { weekdays: [1, 2, 3, 4, 5], holidays: ['2026-01-02'] };

test('identifies working days while respecting municipal holidays', () => {
  assert.equal(calendar.isWorkingDay('2026-01-01T12:00:00Z', options), true);
  assert.equal(calendar.isWorkingDay('2026-01-02T12:00:00Z', options), false);
  assert.equal(calendar.isWorkingDay('2026-01-03T12:00:00Z', options), false);
});

test('moves dates to the next or previous working day', () => {
  assert.equal(calendar.nextWorkingDay('2026-01-03', options).toISOString().slice(0, 10), '2026-01-05');
  assert.equal(calendar.nextWorkingDay('2026-01-04', { ...options, direction: 'previous' }).toISOString().slice(0, 10), '2026-01-01');
});

test('adds business days and counts weekdays inclusively', () => {
  assert.equal(calendar.addWorkingDays('2026-01-01', 1, options).toISOString().slice(0, 10), '2026-01-05');
  assert.equal(calendar.workingDaysBetween('2026-01-01', '2026-01-05', options), 2);
});

test('evaluates service windows and adds service minutes across closing time', () => {
  const settings = { weekdays: [1, 2, 3, 4, 5], opensAt: '09:00', closesAt: '17:00' };
  assert.equal(calendar.isWithinServiceHours('2026-01-05T10:00:00Z', settings), true);
  assert.equal(calendar.isWithinServiceHours('2026-01-05T18:00:00Z', settings), false);
  const due = calendar.addServiceMinutes('2026-01-05T16:00:00Z', 120, settings);
  assert.equal(due.toISOString(), '2026-01-06T10:00:00.000Z');
});

test('rejects invalid service schedules and weekday values', () => {
  assert.throws(() => calendar.serviceWindow({ opensAt: '17:00', closesAt: '09:00' }), /later/);
  assert.throws(() => calendar.normalizeWeekdays([7]), /0.*6/);
});
