'use strict';

const DAY_MS = 86400000;
const DEFAULT_WEEK = Object.freeze([1, 2, 3, 4, 5]);

function validDate(value, field = 'date') {
  const date = value instanceof Date ? new Date(value.getTime()) : new Date(value);
  if (Number.isNaN(date.getTime())) throw new TypeError(`${field} must be a valid date.`);
  return date;
}

function normalizeWeekdays(days = DEFAULT_WEEK) {
  if (!Array.isArray(days) || days.length === 0) throw new TypeError('At least one working weekday is required.');
  const result = [...new Set(days)];
  if (result.some(day => !Number.isInteger(day) || day < 0 || day > 6)) {
    throw new RangeError('Weekdays must be integers from 0 (Sunday) to 6 (Saturday).');
  }
  return new Set(result);
}

function normalizeHolidays(holidays = []) {
  if (!Array.isArray(holidays)) throw new TypeError('holidays must be an array.');
  return new Set(holidays.map(value => validDate(value).toISOString().slice(0, 10)));
}

function dateKey(date) {
  return date.toISOString().slice(0, 10);
}

function isWorkingDay(value, options = {}) {
  const date = validDate(value);
  const weekdays = normalizeWeekdays(options.weekdays || DEFAULT_WEEK);
  const holidays = normalizeHolidays(options.holidays || []);
  return weekdays.has(date.getUTCDay()) && !holidays.has(dateKey(date));
}

function nextWorkingDay(value, options = {}) {
  const date = validDate(value);
  const direction = options.direction === 'previous' ? -1 : 1;
  const inclusive = options.inclusive !== false;
  if (!inclusive) date.setUTCDate(date.getUTCDate() + direction);
  for (let attempt = 0; attempt < 370; attempt += 1) {
    if (isWorkingDay(date, options)) return date;
    date.setUTCDate(date.getUTCDate() + direction);
  }
  throw new RangeError('No working day found within one year.');
}

function addWorkingDays(value, amount, options = {}) {
  if (!Number.isInteger(amount)) throw new TypeError('amount must be an integer.');
  const date = validDate(value);
  if (amount === 0) return isWorkingDay(date, options) ? date : nextWorkingDay(date, options);
  const direction = Math.sign(amount);
  let remaining = Math.abs(amount);
  while (remaining > 0) {
    date.setUTCDate(date.getUTCDate() + direction);
    if (isWorkingDay(date, options)) remaining -= 1;
  }
  return date;
}

function workingDaysBetween(startValue, endValue, options = {}) {
  const start = validDate(startValue, 'start');
  const end = validDate(endValue, 'end');
  if (start > end) return -workingDaysBetween(end, start, options);
  const cursor = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), start.getUTCDate()));
  const last = Date.UTC(end.getUTCFullYear(), end.getUTCMonth(), end.getUTCDate());
  let count = 0;
  while (cursor.getTime() <= last) {
    if (isWorkingDay(cursor, options)) count += 1;
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  return count;
}

function parseTime(value, field) {
  if (typeof value !== 'string' || !/^([01]\d|2[0-3]):[0-5]\d$/.test(value)) {
    throw new TypeError(`${field} must use HH:mm format.`);
  }
  const [hours, minutes] = value.split(':').map(Number);
  return hours * 60 + minutes;
}

function serviceWindow(options = {}) {
  const start = parseTime(options.opensAt || '09:00', 'opensAt');
  const end = parseTime(options.closesAt || '17:00', 'closesAt');
  if (end <= start) throw new RangeError('closesAt must be later than opensAt.');
  return { start, end };
}

function isWithinServiceHours(value, options = {}) {
  const date = validDate(value);
  if (!isWorkingDay(date, options)) return false;
  const window = serviceWindow(options);
  const minute = date.getUTCHours() * 60 + date.getUTCMinutes();
  return minute >= window.start && minute < window.end;
}

function addServiceMinutes(value, minutes, options = {}) {
  if (!Number.isFinite(minutes) || minutes < 0) throw new RangeError('minutes must be non-negative.');
  const date = validDate(value);
  const window = serviceWindow(options);
  let remaining = minutes;
  let cursor = date;
  for (let guard = 0; remaining > 0 && guard < 10000; guard += 1) {
    if (!isWorkingDay(cursor, options)) {
      cursor = nextWorkingDay(cursor, options);
      cursor.setUTCHours(Math.floor(window.start / 60), window.start % 60, 0, 0);
    }
    const currentMinute = cursor.getUTCHours() * 60 + cursor.getUTCMinutes();
    if (currentMinute < window.start) cursor.setUTCHours(Math.floor(window.start / 60), window.start % 60, 0, 0);
    if (currentMinute >= window.end) {
      cursor = nextWorkingDay(cursor, { ...options, inclusive: false });
      cursor.setUTCHours(Math.floor(window.start / 60), window.start % 60, 0, 0);
      continue;
    }
    const nowMinute = cursor.getUTCHours() * 60 + cursor.getUTCMinutes();
    const available = window.end - nowMinute;
    if (remaining <= available) {
      cursor = new Date(cursor.getTime() + remaining * 60000);
      remaining = 0;
    } else {
      remaining -= available;
      cursor = nextWorkingDay(cursor, { ...options, inclusive: false });
      cursor.setUTCHours(Math.floor(window.start / 60), window.start % 60, 0, 0);
    }
  }
  if (remaining > 0) throw new RangeError('Service calendar calculation exceeded its safety limit.');
  return cursor;
}

module.exports = {
  DAY_MS, DEFAULT_WEEK, validDate, normalizeWeekdays, normalizeHolidays,
  isWorkingDay, nextWorkingDay, addWorkingDays, workingDaysBetween,
  serviceWindow, isWithinServiceHours, addServiceMinutes,
};
