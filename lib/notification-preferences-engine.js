'use strict';

const CHANNELS = new Set(['email', 'sms', 'push', 'in-app']);
const CATEGORIES = new Set(['status', 'assignment', 'reminder', 'feedback', 'announcement', 'security']);

function normalizePreferences(input = {}) {
  const channels = {};
  for (const channel of CHANNELS) {
    const configured = input.channels && input.channels[channel];
    channels[channel] = configured === undefined ? channel === 'in-app' : configured === true;
  }
  const categories = {};
  for (const category of CATEGORIES) categories[category] = !input.categories || input.categories[category] !== false;
  return {
    channels,
    categories,
    quietHours: input.quietHours ? { ...input.quietHours } : null,
    timezone: input.timezone || 'UTC',
    language: input.language || 'en',
    updatedAt: input.updatedAt || null,
  };
}

function parseClock(value) {
  if (typeof value !== 'string' || !/^([01]\d|2[0-3]):[0-5]\d$/.test(value)) throw new TypeError('Quiet hour values must use HH:mm.');
  const [hours, minutes] = value.split(':').map(Number);
  return hours * 60 + minutes;
}

function isQuietTime(value, quietHours) {
  if (!quietHours || quietHours.enabled === false) return false;
  const start = parseClock(quietHours.start);
  const end = parseClock(quietHours.end);
  if (start === end) return true;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) throw new TypeError('A valid notification timestamp is required.');
  const minute = date.getUTCHours() * 60 + date.getUTCMinutes();
  return start < end ? minute >= start && minute < end : minute >= start || minute < end;
}

function eligibleChannels(preferences, notification, options = {}) {
  const normalized = normalizePreferences(preferences);
  const category = notification.category || 'status';
  if (!CATEGORIES.has(category)) throw new TypeError('Unknown notification category.');
  if (!normalized.categories[category]) return [];
  const now = options.now || new Date();
  const quiet = isQuietTime(now, normalized.quietHours);
  const transactional = notification.transactional === true || category === 'security';
  return [...CHANNELS].filter(channel => {
    if (!normalized.channels[channel]) return false;
    if (quiet && !transactional && channel !== 'in-app') return false;
    if (channel === 'sms' && !notification.phone) return false;
    if (channel === 'email' && !notification.email) return false;
    if (channel === 'push' && !notification.pushToken) return false;
    return true;
  });
}

function buildDeliveryPlan(preferences, notification, options = {}) {
  const channels = eligibleChannels(preferences, notification, options);
  const preferredOrder = options.channelOrder || ['push', 'email', 'sms', 'in-app'];
  const ordered = preferredOrder.filter(channel => channels.includes(channel));
  for (const channel of channels) if (!ordered.includes(channel)) ordered.push(channel);
  return {
    recipientId: notification.recipientId || null,
    category: notification.category || 'status',
    channels: ordered,
    deferred: channels.length === 0,
    reason: channels.length ? null : 'No eligible delivery channel is configured.',
    language: normalizePreferences(preferences).language,
  };
}

function shouldBatch(notification, preferences = {}) {
  if (notification.transactional || notification.category === 'security') return false;
  return preferences.digestEnabled === true
    && ['announcement', 'reminder'].includes(notification.category);
}

function groupDigest(notifications, options = {}) {
  if (!Array.isArray(notifications)) throw new TypeError('notifications must be an array.');
  const groups = new Map();
  for (const item of notifications) {
    const recipient = item.recipientId || 'unknown';
    if (!groups.has(recipient)) groups.set(recipient, []);
    groups.get(recipient).push(item);
  }
  return [...groups.entries()].map(([recipientId, items]) => ({
    recipientId,
    count: items.length,
    items: items.sort((a, b) => new Date(a.createdAt || 0) - new Date(b.createdAt || 0)).slice(0, options.maximumItems || 50),
  }));
}

module.exports = { CHANNELS, CATEGORIES, normalizePreferences, parseClock, isQuietTime, eligibleChannels, buildDeliveryPlan, shouldBatch, groupDigest };
