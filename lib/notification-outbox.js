'use strict';

const crypto = require('node:crypto');

const DEFAULT_POLICY = Object.freeze({
  maxAttempts: 6,
  baseDelayMs: 1000,
  maxDelayMs: 60 * 60 * 1000,
  leaseMs: 30_000,
  jitterRatio: 0.15,
});

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function stableKey(value) {
  return crypto.createHash('sha256').update(JSON.stringify(value)).digest('hex');
}

function validatePolicy(policy) {
  for (const key of ['maxAttempts', 'baseDelayMs', 'maxDelayMs', 'leaseMs']) {
    if (!Number.isFinite(policy[key]) || policy[key] <= 0) throw new RangeError(`${key} must be positive.`);
  }
  if (policy.maxAttempts % 1 !== 0 || policy.jitterRatio < 0 || policy.jitterRatio > 1) {
    throw new RangeError('Invalid retry policy.');
  }
}

function calculateBackoff(attempt, policy = DEFAULT_POLICY, random = Math.random) {
  const settings = { ...DEFAULT_POLICY, ...policy };
  validatePolicy(settings);
  if (!Number.isInteger(attempt) || attempt < 1) throw new RangeError('attempt must be a positive integer.');
  const exponential = Math.min(settings.maxDelayMs, settings.baseDelayMs * (2 ** (attempt - 1)));
  const jitter = exponential * settings.jitterRatio * ((random() * 2) - 1);
  return Math.max(0, Math.round(exponential + jitter));
}

class NotificationOutbox {
  constructor(options = {}) {
    this.policy = { ...DEFAULT_POLICY, ...(options.policy || {}) };
    validatePolicy(this.policy);
    this.clock = options.clock || (() => Date.now());
    this.random = options.random || Math.random;
    this.records = new Map();
    this.idempotency = new Map();
    this.deadLetters = [];
    this.sequence = 0;
  }

  enqueue(message, options = {}) {
    if (!message || typeof message !== 'object' || Array.isArray(message)) {
      throw new TypeError('Notification message must be an object.');
    }
    if (!message.recipient || !message.channel || !message.template) {
      throw new TypeError('recipient, channel and template are required.');
    }
    const key = options.idempotencyKey || stableKey({
      recipient: message.recipient,
      channel: message.channel,
      template: message.template,
      payload: message.payload || {},
      aggregateId: message.aggregateId || null,
    });
    if (this.idempotency.has(key)) return clone(this.records.get(this.idempotency.get(key)));
    const now = this.clock();
    const id = `outbox-${++this.sequence}`;
    const record = {
      id, key, message: clone(message), status: 'pending', attempts: 0,
      createdAt: now, updatedAt: now, nextAttemptAt: now,
      leaseOwner: null, leaseUntil: null, lastError: null, deliveredAt: null,
    };
    this.records.set(id, record);
    this.idempotency.set(key, id);
    return clone(record);
  }

  claim(workerId, options = {}) {
    if (!workerId || typeof workerId !== 'string') throw new TypeError('workerId is required.');
    const now = this.clock();
    const limit = options.limit ?? 10;
    if (!Number.isInteger(limit) || limit < 1 || limit > 500) throw new RangeError('limit must be between 1 and 500.');
    const eligible = [...this.records.values()]
      .filter(record => record.status === 'pending' && record.nextAttemptAt <= now)
      .sort((a, b) => a.nextAttemptAt - b.nextAttemptAt || a.createdAt - b.createdAt)
      .slice(0, limit);
    return eligible.map(record => {
      record.status = 'processing';
      record.leaseOwner = workerId;
      record.leaseUntil = now + this.policy.leaseMs;
      record.updatedAt = now;
      return clone(record);
    });
  }

  acknowledge(id, workerId, result = {}) {
    const record = this.#ownedRecord(id, workerId);
    record.status = 'delivered';
    record.deliveredAt = this.clock();
    record.updatedAt = record.deliveredAt;
    record.providerMessageId = result.providerMessageId || null;
    record.leaseOwner = null;
    record.leaseUntil = null;
    return clone(record);
  }

  reject(id, workerId, error) {
    const record = this.#ownedRecord(id, workerId);
    const now = this.clock();
    record.attempts += 1;
    record.lastError = String(error && error.message ? error.message : error || 'Delivery failed').slice(0, 500);
    record.updatedAt = now;
    record.leaseOwner = null;
    record.leaseUntil = null;
    if (record.attempts >= this.policy.maxAttempts) {
      record.status = 'dead';
      this.deadLetters.push({ ...clone(record), deadAt: now });
    } else {
      record.status = 'pending';
      record.nextAttemptAt = now + calculateBackoff(record.attempts, this.policy, this.random);
    }
    return clone(record);
  }

  recoverExpiredLeases() {
    const now = this.clock();
    const recovered = [];
    for (const record of this.records.values()) {
      if (record.status !== 'processing' || record.leaseUntil > now) continue;
      record.status = 'pending';
      record.leaseOwner = null;
      record.leaseUntil = null;
      record.nextAttemptAt = now;
      record.updatedAt = now;
      recovered.push(record.id);
    }
    return recovered;
  }

  get(id) {
    const record = this.records.get(id);
    return record ? clone(record) : null;
  }

  list(options = {}) {
    const statuses = options.status ? new Set([options.status]) : null;
    return [...this.records.values()]
      .filter(record => !statuses || statuses.has(record.status))
      .sort((a, b) => b.createdAt - a.createdAt)
      .slice(0, options.limit || 100)
      .map(clone);
  }

  stats() {
    const counts = { pending: 0, processing: 0, delivered: 0, dead: 0 };
    for (const record of this.records.values()) counts[record.status] += 1;
    return { total: this.records.size, ...counts, deadLetterCount: this.deadLetters.length };
  }

  #ownedRecord(id, workerId) {
    const record = this.records.get(id);
    if (!record) throw new Error('Notification record not found.');
    if (record.status !== 'processing' || record.leaseOwner !== workerId) {
      throw new Error('Notification lease is not owned by this worker.');
    }
    if (record.leaseUntil <= this.clock()) throw new Error('Notification lease has expired.');
    return record;
  }
}

module.exports = { NotificationOutbox, calculateBackoff, DEFAULT_POLICY };
