'use strict';

const TERMINAL = new Set(['Resolved', 'Rejected', 'Closed']);
const TRANSITIONS = Object.freeze({
  Submitted: new Set(['Acknowledged', 'In Progress', 'Rejected']),
  Acknowledged: new Set(['In Progress', 'Resolved', 'Rejected']),
  'In Progress': new Set(['On Hold', 'Resolved', 'Rejected']),
  'On Hold': new Set(['In Progress', 'Resolved', 'Rejected']),
  Resolved: new Set(['Reopened', 'Closed']),
  Reopened: new Set(['Acknowledged', 'In Progress', 'Rejected']),
  Rejected: new Set(['Reopened']),
  Closed: new Set(),
});

function assertStatus(status) {
  if (!Object.hasOwn(TRANSITIONS, status)) throw new TypeError(`Unknown complaint status: ${status}`);
  return status;
}

function allowedTransitions(status) {
  return [...TRANSITIONS[assertStatus(status)]];
}

function canTransition(from, to) {
  return TRANSITIONS[assertStatus(from)].has(to);
}

function transitionComplaint(complaint, nextStatus, actor, options = {}) {
  if (!complaint || typeof complaint !== 'object') throw new TypeError('Complaint is required.');
  const current = assertStatus(complaint.status);
  assertStatus(nextStatus);
  if (!canTransition(current, nextStatus)) {
    throw Object.assign(new Error(`Transition from ${current} to ${nextStatus} is not allowed.`), { code: 'INVALID_TRANSITION' });
  }
  if (!actor || typeof actor !== 'string' || !actor.trim()) throw new TypeError('An actor is required.');
  const now = options.now ? new Date(options.now) : new Date();
  if (Number.isNaN(now.getTime())) throw new TypeError('A valid transition timestamp is required.');
  if (nextStatus === 'Reopened' && options.reopenReason && String(options.reopenReason).trim().length < 8) {
    throw new RangeError('Reopen reason must contain at least eight characters.');
  }
  const event = {
    from: current,
    to: nextStatus,
    actor: actor.trim(),
    at: now.toISOString(),
    note: options.note ? String(options.note).trim().slice(0, 1000) : '',
    reason: options.reopenReason ? String(options.reopenReason).trim().slice(0, 500) : '',
  };
  const history = Array.isArray(complaint.statusHistory) ? complaint.statusHistory.slice() : [];
  history.push(event);
  return {
    ...complaint,
    status: nextStatus,
    statusHistory: history,
    updatedAt: event.at,
    ...(nextStatus === 'Resolved' ? { resolvedAt: event.at } : {}),
    ...(nextStatus === 'Reopened' ? { reopenedAt: event.at, resolvedAt: null } : {}),
    ...(nextStatus === 'Closed' ? { closedAt: event.at } : {}),
  };
}

function summarizeLifecycle(complaint) {
  if (!complaint || typeof complaint !== 'object') throw new TypeError('Complaint is required.');
  const history = Array.isArray(complaint.statusHistory) ? complaint.statusHistory : [];
  const transitions = history.map(item => ({
    from: item.from,
    to: item.to,
    at: item.at,
    actor: item.actor,
  }));
  const reopenCount = transitions.filter(item => item.to === 'Reopened').length;
  const rejectedCount = transitions.filter(item => item.to === 'Rejected').length;
  const first = history.length ? new Date(history[0].at) : null;
  const last = history.length ? new Date(history[history.length - 1].at) : null;
  return {
    currentStatus: complaint.status,
    transitionCount: history.length,
    reopenCount,
    rejectedCount,
    isTerminal: TERMINAL.has(complaint.status),
    firstTransitionAt: first && !Number.isNaN(first.getTime()) ? first.toISOString() : null,
    lastTransitionAt: last && !Number.isNaN(last.getTime()) ? last.toISOString() : null,
    allowedNextStatuses: allowedTransitions(complaint.status),
  };
}

function assertLifecycleIntegrity(complaint) {
  if (!complaint || typeof complaint !== 'object') return { valid: false, errors: ['Complaint is required.'] };
  const errors = [];
  let expected = 'Submitted';
  const history = Array.isArray(complaint.statusHistory) ? complaint.statusHistory : [];
  for (let index = 0; index < history.length; index += 1) {
    const event = history[index];
    if (!event || event.from !== expected) {
      errors.push(`History entry ${index} has an unexpected starting status.`);
      continue;
    }
    if (!canTransition(event.from, event.to)) errors.push(`History entry ${index} contains an invalid transition.`);
    if (!event.actor || !event.at || Number.isNaN(new Date(event.at).getTime())) {
      errors.push(`History entry ${index} is missing actor or valid timestamp.`);
    }
    expected = event.to;
  }
  if (history.length && expected !== complaint.status) errors.push('Current status does not match the last history entry.');
  return { valid: errors.length === 0, errors, derivedStatus: expected };
}

function calculateActiveDuration(history, options = {}) {
  if (!Array.isArray(history)) throw new TypeError('history must be an array.');
  const startAt = options.startAt ? new Date(options.startAt) : null;
  const endAt = options.endAt ? new Date(options.endAt) : new Date();
  if (Number.isNaN(endAt.getTime()) || (startAt && Number.isNaN(startAt.getTime()))) {
    throw new TypeError('Duration boundaries must be valid dates.');
  }
  const events = history.slice().sort((a, b) => new Date(a.at) - new Date(b.at));
  let activeSince = startAt;
  let activeMs = 0;
  for (const event of events) {
    const at = new Date(event.at);
    if (Number.isNaN(at.getTime()) || at > endAt) continue;
    if (event.to === 'On Hold' && activeSince) {
      activeMs += Math.max(0, at - activeSince);
      activeSince = null;
    } else if (event.from === 'On Hold' && !activeSince) {
      activeSince = at;
    }
  }
  if (activeSince) activeMs += Math.max(0, endAt - activeSince);
  return { activeMilliseconds: activeMs, activeHours: Number((activeMs / 3600000).toFixed(2)) };
}

module.exports = {
  TERMINAL, TRANSITIONS, allowedTransitions, canTransition, transitionComplaint,
  summarizeLifecycle, assertLifecycleIntegrity, calculateActiveDuration,
};
