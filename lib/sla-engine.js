'use strict';

const DEFAULT_TARGETS = Object.freeze({
  High: { acknowledgeMinutes: 30, resolveMinutes: 240 },
  Medium: { acknowledgeMinutes: 120, resolveMinutes: 1440 },
  Low: { acknowledgeMinutes: 480, resolveMinutes: 4320 },
});

function validTimestamp(value, label) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) throw new TypeError(`${label} must be a valid timestamp.`);
  return date;
}

function targetFor(priority, targets = DEFAULT_TARGETS) {
  const target = targets[priority];
  if (!target) throw new TypeError(`No SLA target configured for priority ${priority}.`);
  for (const key of ['acknowledgeMinutes', 'resolveMinutes']) {
    if (!Number.isFinite(target[key]) || target[key] < 0) throw new RangeError(`Invalid SLA ${key} for ${priority}.`);
  }
  return target;
}

function elapsedMinutes(start, end, pauses = []) {
  let elapsed = Math.max(0, end - start);
  for (const pause of pauses) {
    if (!pause || !pause.startedAt) continue;
    const pauseStart = validTimestamp(pause.startedAt, 'pause.startedAt');
    const pauseEnd = pause.endedAt ? validTimestamp(pause.endedAt, 'pause.endedAt') : end;
    const overlapStart = Math.max(start.getTime(), pauseStart.getTime());
    const overlapEnd = Math.min(end.getTime(), pauseEnd.getTime());
    if (overlapEnd > overlapStart) elapsed -= overlapEnd - overlapStart;
  }
  return Math.max(0, elapsed / 60000);
}

function evaluateSla(complaint, options = {}) {
  if (!complaint || typeof complaint !== 'object') throw new TypeError('Complaint is required.');
  const targets = options.targets || DEFAULT_TARGETS;
  const target = targetFor(complaint.priority, targets);
  const now = options.now ? validTimestamp(options.now, 'now') : new Date();
  const createdAt = validTimestamp(complaint.createdAt || complaint.created_at, 'createdAt');
  const acknowledgedAt = complaint.acknowledgedAt ? validTimestamp(complaint.acknowledgedAt, 'acknowledgedAt') : null;
  const resolvedAt = complaint.resolvedAt ? validTimestamp(complaint.resolvedAt, 'resolvedAt') : null;
  const pauses = Array.isArray(complaint.slaPauses) ? complaint.slaPauses : [];
  const ackEnd = acknowledgedAt || now;
  const resolutionEnd = resolvedAt || now;
  const acknowledgementElapsed = elapsedMinutes(createdAt, ackEnd, pauses);
  const resolutionElapsed = elapsedMinutes(createdAt, resolutionEnd, pauses);
  const isResolved = Boolean(resolvedAt);
  const isAcknowledged = Boolean(acknowledgedAt);
  const acknowledgementBreached = !isAcknowledged && acknowledgementElapsed > target.acknowledgeMinutes;
  const resolutionBreached = !isResolved && resolutionElapsed > target.resolveMinutes;
  const remainingAcknowledgementMinutes = Math.max(0, target.acknowledgeMinutes - acknowledgementElapsed);
  const remainingResolutionMinutes = Math.max(0, target.resolveMinutes - resolutionElapsed);
  return {
    priority: complaint.priority,
    acknowledgement: {
      targetMinutes: target.acknowledgeMinutes,
      elapsedMinutes: Number(acknowledgementElapsed.toFixed(2)),
      breached: acknowledgementBreached,
      remainingMinutes: Number(remainingAcknowledgementMinutes.toFixed(2)),
      completed: isAcknowledged,
    },
    resolution: {
      targetMinutes: target.resolveMinutes,
      elapsedMinutes: Number(resolutionElapsed.toFixed(2)),
      breached: resolutionBreached,
      remainingMinutes: Number(remainingResolutionMinutes.toFixed(2)),
      completed: isResolved,
    },
    breached: acknowledgementBreached || resolutionBreached,
    stage: isResolved ? 'completed' : resolutionBreached ? 'resolution-overdue'
      : acknowledgementBreached ? 'acknowledgement-overdue'
        : !isAcknowledged ? 'awaiting-acknowledgement' : 'in-progress',
  };
}

function escalationLevel(evaluation, policy = {}) {
  if (!evaluation || !evaluation.breached) return 0;
  const elapsed = evaluation.resolution.elapsedMinutes;
  const target = evaluation.resolution.targetMinutes;
  const ratio = target === 0 ? Infinity : elapsed / target;
  const thresholds = policy.thresholds || [1, 1.5, 2, 3];
  return thresholds.reduce((level, threshold, index) => ratio >= threshold ? index + 1 : level, 0);
}

function buildEscalationAction(complaint, evaluation, options = {}) {
  const level = escalationLevel(evaluation, options.policy || {});
  if (!level) return null;
  const recipients = (options.recipients || []).filter(Boolean);
  return {
    complaintReference: complaint.reference || complaint.id,
    level,
    reason: evaluation.resolution.breached ? 'Resolution target exceeded.' : 'Acknowledgement target exceeded.',
    recipients,
    recommendedAction: level >= 3 ? 'manager-review' : level === 2 ? 'department-supervisor' : 'department-reminder',
    createdAt: (options.now ? validTimestamp(options.now, 'now') : new Date()).toISOString(),
  };
}

function summarizeSla(complaints, options = {}) {
  if (!Array.isArray(complaints)) throw new TypeError('complaints must be an array.');
  const rows = complaints.map(complaint => ({ complaint, evaluation: evaluateSla(complaint, options) }));
  return {
    total: rows.length,
    breached: rows.filter(row => row.evaluation.breached).length,
    acknowledgementBreaches: rows.filter(row => row.evaluation.acknowledgement.breached).length,
    resolutionBreaches: rows.filter(row => row.evaluation.resolution.breached).length,
    onTrack: rows.filter(row => !row.evaluation.breached).length,
    byPriority: Object.fromEntries(['High', 'Medium', 'Low'].map(priority => [priority, {
      total: rows.filter(row => row.complaint.priority === priority).length,
      breached: rows.filter(row => row.complaint.priority === priority && row.evaluation.breached).length,
    }])),
    items: rows.map(row => ({
      reference: row.complaint.reference || row.complaint.id,
      evaluation: row.evaluation,
    })),
  };
}

module.exports = { DEFAULT_TARGETS, validTimestamp, targetFor, elapsedMinutes, evaluateSla, escalationLevel, buildEscalationAction, summarizeSla };
