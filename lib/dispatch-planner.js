'use strict';

const { distanceKm } = require('./geo-distance');

function workloadOf(assignee, openAssignments) {
  const active = openAssignments.filter(item => item.assignedTo === assignee.id
    && !['Resolved', 'Rejected', 'Closed'].includes(item.status));
  const weight = active.reduce((sum, item) => sum + (item.priority === 'High' ? 3 : item.priority === 'Medium' ? 2 : 1), 0);
  return { count: active.length, weight };
}

function validateAssignee(assignee) {
  return Boolean(assignee && assignee.id && assignee.department
    && (!assignee.location || (Number.isFinite(assignee.location.latitude) && Number.isFinite(assignee.location.longitude))));
}

function candidateScore(complaint, assignee, openAssignments, options = {}) {
  const load = workloadOf(assignee, openAssignments);
  const capacity = Number.isFinite(assignee.capacity) && assignee.capacity > 0 ? assignee.capacity : 5;
  const utilization = load.weight / capacity;
  const departmentMatch = assignee.department === complaint.department;
  let distance = null;
  if (complaint.location && assignee.location) distance = distanceKm(complaint.location, assignee.location);
  const distancePenalty = distance === null ? 0.2 : Math.min(1, distance / (options.maximumDistanceKm || 20));
  const utilizationPenalty = Math.min(1.5, utilization);
  const score = (departmentMatch ? 2 : -2) - utilizationPenalty - distancePenalty;
  return {
    assigneeId: assignee.id,
    department: assignee.department,
    score: Number(score.toFixed(4)),
    workload: load,
    capacity,
    utilization: Number((utilization * 100).toFixed(2)),
    distanceKm: distance === null ? null : Number(distance.toFixed(3)),
    eligible: departmentMatch && load.count < capacity,
    reasons: [
      departmentMatch ? 'department-match' : 'department-mismatch',
      utilization >= 1 ? 'at-capacity' : 'has-capacity',
      distance === null ? 'distance-unavailable' : 'distance-estimated',
    ],
  };
}

function rankAssignees(complaint, assignees, openAssignments = [], options = {}) {
  if (!complaint || !Array.isArray(assignees) || !Array.isArray(openAssignments)) {
    throw new TypeError('Complaint, assignees and assignments are required.');
  }
  return assignees.filter(validateAssignee)
    .map(assignee => candidateScore(complaint, assignee, openAssignments, options))
    .filter(candidate => candidate.eligible)
    .sort((a, b) => b.score - a.score || a.workload.count - b.workload.count || a.assigneeId.localeCompare(b.assigneeId));
}

function planDispatch(complaints, assignees, assignments = [], options = {}) {
  if (!Array.isArray(complaints)) throw new TypeError('complaints must be an array.');
  const pending = complaints.filter(item => !item.assignedTo && !['Resolved', 'Rejected', 'Closed'].includes(item.status))
    .sort((a, b) => (b.priority === 'High' ? 3 : b.priority === 'Medium' ? 2 : 1)
      - (a.priority === 'High' ? 3 : a.priority === 'Medium' ? 2 : 1));
  const projected = assignments.slice();
  const plans = [];
  for (const complaint of pending) {
    const candidates = rankAssignees(complaint, assignees, projected, options);
    const selected = candidates[0] || null;
    plans.push({
      complaintId: complaint.id,
      reference: complaint.reference,
      assigneeId: selected && selected.assigneeId,
      department: complaint.department,
      status: selected ? 'recommended' : 'unassigned',
      candidates: candidates.slice(0, options.candidateLimit || 3),
    });
    if (selected && options.reserveCapacity === true) projected.push({
      assignedTo: selected.assigneeId, status: 'In Progress', priority: complaint.priority,
    });
  }
  return {
    generatedAt: (options.now ? new Date(options.now) : new Date()).toISOString(),
    total: plans.length,
    recommended: plans.filter(item => item.status === 'recommended').length,
    unassigned: plans.filter(item => item.status === 'unassigned').length,
    plans,
  };
}

function dispatchSummary(plan) {
  if (!plan || !Array.isArray(plan.plans)) throw new TypeError('A dispatch plan is required.');
  const byDepartment = new Map();
  for (const item of plan.plans) {
    const key = item.department || 'Unassigned';
    byDepartment.set(key, (byDepartment.get(key) || 0) + 1);
  }
  return {
    total: plan.total,
    recommended: plan.recommended,
    unassigned: plan.unassigned,
    byDepartment: [...byDepartment.entries()].map(([department, count]) => ({ department, count })),
  };
}

module.exports = { workloadOf, validateAssignee, candidateScore, rankAssignees, planDispatch, dispatchSummary };
