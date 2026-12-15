'use strict';

function validDate(value, label = 'date') {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) throw new TypeError(`${label} must be a valid date.`);
  return date;
}

function overlap(startA, endA, startB, endB) {
  return startA < endB && startB < endA;
}

function validateSlot(slot) {
  if (!slot || !slot.assigneeId || !slot.startAt || !slot.endAt) throw new TypeError('Visit slot requires assignee, start and end.');
  const start = validDate(slot.startAt, 'startAt');
  const end = validDate(slot.endAt, 'endAt');
  if (end <= start) throw new RangeError('Visit end must be after start.');
  return { ...slot, start, end };
}

function isAvailable(assigneeId, proposed, reservations) {
  const candidate = validateSlot({ ...proposed, assigneeId });
  return !reservations.some(reservation => {
    if (reservation.assigneeId !== assigneeId || reservation.status === 'cancelled') return false;
    const existing = validateSlot(reservation);
    return overlap(candidate.start, candidate.end, existing.start, existing.end);
  });
}

function candidateAssignees(visit, staff, reservations = [], options = {}) {
  if (!Array.isArray(staff) || !Array.isArray(reservations)) throw new TypeError('staff and reservations must be arrays.');
  const durationMinutes = options.durationMinutes || 60;
  if (!Number.isInteger(durationMinutes) || durationMinutes < 15 || durationMinutes > 480) throw new RangeError('Visit duration must be between 15 and 480 minutes.');
  const start = validDate(visit.startAt);
  const end = new Date(start.getTime() + durationMinutes * 60000);
  const proposed = { startAt: start, endAt: end };
  return staff.filter(person => person && person.id && (!visit.department || person.department === visit.department))
    .filter(person => isAvailable(person.id, { ...proposed, assigneeId: person.id }, reservations))
    .map(person => {
      const assigned = reservations.filter(item => item.assigneeId === person.id && item.status !== 'cancelled');
      const completed = assigned.filter(item => item.status === 'completed').length;
      return {
        assigneeId: person.id,
        department: person.department,
        activeVisits: assigned.length - completed,
        totalVisits: assigned.length,
        proposedStartAt: start.toISOString(),
        proposedEndAt: end.toISOString(),
      };
    })
    .sort((a, b) => a.activeVisits - b.activeVisits || a.totalVisits - b.totalVisits || a.assigneeId.localeCompare(b.assigneeId));
}

function allocateVisit(visit, staff, reservations = [], options = {}) {
  const candidates = candidateAssignees(visit, staff, reservations, options);
  if (!candidates.length) return { allocated: false, reason: 'No available field officer matches this visit window.', candidates: [] };
  const selected = candidates[0];
  return {
    allocated: true,
    assigneeId: selected.assigneeId,
    department: selected.department,
    slot: { startAt: selected.proposedStartAt, endAt: selected.proposedEndAt },
    workload: { activeVisits: selected.activeVisits, totalVisits: selected.totalVisits },
    candidates: candidates.slice(0, options.candidateLimit || 3),
  };
}

function rescheduleVisit(visit, newStartAt, staff, reservations = [], options = {}) {
  const plan = allocateVisit({ ...visit, startAt: newStartAt }, staff, reservations.filter(item => item.id !== visit.id), options);
  return { ...plan, previousStartAt: visit.startAt, rescheduled: plan.allocated };
}

function calendarForAssignee(assigneeId, reservations, options = {}) {
  if (!Array.isArray(reservations)) throw new TypeError('reservations must be an array.');
  const start = options.from ? validDate(options.from) : new Date(0);
  const end = options.to ? validDate(options.to) : new Date('9999-12-31T00:00:00Z');
  return reservations.filter(item => item.assigneeId === assigneeId && item.status !== 'cancelled')
    .map(validateSlot)
    .filter(item => item.end >= start && item.start <= end)
    .sort((a, b) => a.start - b.start)
    .map(item => ({
      id: item.id || null,
      startAt: item.start.toISOString(),
      endAt: item.end.toISOString(),
      status: item.status || 'scheduled',
      complaintReference: item.complaintReference || null,
    }));
}

module.exports = { validDate, overlap, validateSlot, isAvailable, candidateAssignees, allocateVisit, rescheduleVisit, calendarForAssignee };
