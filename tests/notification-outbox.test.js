'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { NotificationOutbox, calculateBackoff } = require('../lib/notification-outbox');

function message() {
  return { recipient: 'citizen@example.test', channel: 'email', template: 'complaint-updated', payload: { reference: 'CT-1' } };
}

test('deduplicates enqueue operations with idempotency keys', () => {
  const outbox = new NotificationOutbox();
  const first = outbox.enqueue(message(), { idempotencyKey: 'same' });
  const second = outbox.enqueue(message(), { idempotencyKey: 'same' });
  assert.equal(first.id, second.id);
  assert.equal(outbox.stats().total, 1);
});

test('claims due work and requires the lease owner to acknowledge', () => {
  let now = 1000;
  const outbox = new NotificationOutbox({ clock: () => now });
  const record = outbox.enqueue(message());
  const [claimed] = outbox.claim('worker-a');
  assert.equal(claimed.id, record.id);
  assert.throws(() => outbox.acknowledge(record.id, 'worker-b'), /not owned/);
  assert.equal(outbox.acknowledge(record.id, 'worker-a', { providerMessageId: 'mail-1' }).status, 'delivered');
});

test('retries failed deliveries with bounded exponential delay', () => {
  let now = 1000;
  const outbox = new NotificationOutbox({
    clock: () => now,
    random: () => 0.5,
    policy: { baseDelayMs: 100, jitterRatio: 0, maxAttempts: 3 },
  });
  outbox.enqueue(message());
  outbox.claim('worker');
  const failed = outbox.reject('outbox-1', 'worker', new Error('provider unavailable'));
  assert.equal(failed.status, 'pending');
  assert.equal(failed.nextAttemptAt, 1100);
  assert.equal(calculateBackoff(3, { baseDelayMs: 100, jitterRatio: 0 }), 400);
  now = 1100;
  assert.equal(outbox.claim('worker').length, 1);
});

test('moves repeatedly failed deliveries to the dead-letter queue', () => {
  const outbox = new NotificationOutbox({ random: () => 0.5, policy: { maxAttempts: 1 } });
  outbox.enqueue(message());
  outbox.claim('worker');
  assert.equal(outbox.reject('outbox-1', 'worker', 'permanent failure').status, 'dead');
  assert.equal(outbox.stats().deadLetterCount, 1);
});

test('recovers expired leases for another worker', () => {
  let now = 0;
  const outbox = new NotificationOutbox({ clock: () => now, policy: { leaseMs: 10 } });
  outbox.enqueue(message());
  outbox.claim('worker-a');
  now = 11;
  assert.deepEqual(outbox.recoverExpiredLeases(), ['outbox-1']);
  assert.equal(outbox.claim('worker-b').length, 1);
});
