'use strict';

const DEFAULT_PLAYBOOKS = Object.freeze({
  'Waste & cleanliness': [
    'Confirm the reported location and access route.',
    'Inspect waste volume and check for hazardous material.',
    'Assign a collection crew and suitable vehicle.',
    'Record before-and-after evidence and disposal destination.',
    'Notify the citizen and request service feedback.',
  ],
  'Roads and streetlights': [
    'Verify the location and assess traffic or pedestrian exposure.',
    'Install temporary safety controls when required.',
    'Assign the responsible maintenance crew.',
    'Complete repair and capture geotagged completion evidence.',
    'Inspect the repaired asset before closing the complaint.',
  ],
  'Water and drainage': [
    'Check for active leakage, flooding or contamination risk.',
    'Protect nearby residents and isolate the affected area if needed.',
    'Dispatch the water or drainage response team.',
    'Record repair work and verify service restoration.',
    'Notify affected residents of the outcome.',
  ],
  'Public health services': [
    'Assess immediate exposure and public health implications.',
    'Escalate urgent hazards to the designated health authority.',
    'Coordinate inspection with the responsible municipal team.',
    'Document corrective action and follow-up requirements.',
    'Review whether additional community notification is needed.',
  ],
});

function normalizeKey(value) {
  return String(value || '').trim().toLowerCase();
}

function selectPlaybook(category, registry = DEFAULT_PLAYBOOKS) {
  const entry = Object.entries(registry).find(([key]) => normalizeKey(key) === normalizeKey(category));
  return entry ? { category: entry[0], steps: entry[1].slice() } : null;
}

function priorityAdjustments(priority) {
  if (priority === 'High') return { responseWindowHours: 4, supervisorRequired: true, checkInHours: 1 };
  if (priority === 'Medium') return { responseWindowHours: 24, supervisorRequired: false, checkInHours: 8 };
  return { responseWindowHours: 72, supervisorRequired: false, checkInHours: 24 };
}

function buildResponsePlan(complaint, options = {}) {
  if (!complaint || typeof complaint !== 'object') throw new TypeError('Complaint is required.');
  const playbook = selectPlaybook(complaint.category, options.playbooks || DEFAULT_PLAYBOOKS);
  const priority = complaint.priority || 'Low';
  const timing = priorityAdjustments(priority);
  const safety = options.safetyAssessment || null;
  const steps = playbook ? playbook.steps : [
    'Confirm the issue category and location.',
    'Identify the responsible municipal department.',
    'Assign an officer for inspection.',
    'Record corrective action and citizen communication.',
  ];
  if (safety && safety.requiresSupervisorReview) steps.unshift('Obtain supervisor review of the safety assessment.');
  const generatedAt = options.now ? new Date(options.now) : new Date();
  if (Number.isNaN(generatedAt.getTime())) throw new TypeError('now must be a valid date.');
  const dueAt = new Date(generatedAt.getTime() + timing.responseWindowHours * 3600000);
  return {
    complaintReference: complaint.reference || complaint.id || null,
    category: playbook ? playbook.category : complaint.category || 'Uncategorized',
    priority,
    department: complaint.department || null,
    generatedAt: generatedAt.toISOString(),
    targetResponseAt: dueAt.toISOString(),
    supervisorRequired: timing.supervisorRequired || Boolean(safety && safety.requiresSupervisorReview),
    checkInHours: timing.checkInHours,
    steps: steps.map((description, index) => ({ number: index + 1, description, completed: false })),
  };
}

function completePlanStep(plan, stepNumber, actor, options = {}) {
  if (!plan || !Array.isArray(plan.steps)) throw new TypeError('A response plan is required.');
  if (!Number.isInteger(stepNumber) || stepNumber < 1 || stepNumber > plan.steps.length) throw new RangeError('stepNumber is outside the plan.');
  if (!actor || !String(actor).trim()) throw new TypeError('An actor is required.');
  const steps = plan.steps.map(step => step.number === stepNumber
    ? { ...step, completed: true, completedBy: String(actor).trim(), completedAt: (options.now ? new Date(options.now) : new Date()).toISOString() }
    : { ...step });
  return { ...plan, steps, completedCount: steps.filter(step => step.completed).length };
}

function planProgress(plan) {
  if (!plan || !Array.isArray(plan.steps)) throw new TypeError('A response plan is required.');
  const completed = plan.steps.filter(step => step.completed).length;
  return {
    totalSteps: plan.steps.length,
    completedSteps: completed,
    remainingSteps: plan.steps.length - completed,
    completionRate: plan.steps.length ? Number((completed / plan.steps.length * 100).toFixed(2)) : 100,
    complete: completed === plan.steps.length,
  };
}

module.exports = { DEFAULT_PLAYBOOKS, normalizeKey, selectPlaybook, priorityAdjustments, buildResponsePlan, completePlanStep, planProgress };
