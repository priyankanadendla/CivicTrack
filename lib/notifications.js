'use strict';
const TEMPLATES = Object.freeze({
  complaint_received: ({ reference, citizen = 'Citizen' }) => ({ subject: `Complaint ${reference} received`, message: `Hello ${citizen}, your complaint ${reference} has been registered. We will keep you updated.` }),
  status_changed: ({ reference, status }) => ({ subject: `Update for complaint ${reference}`, message: `The status of complaint ${reference} is now: ${status}.` }),
  complaint_resolved: ({ reference, resolutionNote = 'The reported issue has been addressed.' }) => ({ subject: `Complaint ${reference} resolved`, message: `Complaint ${reference} is marked resolved. ${resolutionNote}` })
});
function renderNotification(type, payload = {}) {
  const render = TEMPLATES[type];
  if (!render) throw new RangeError(`Unsupported notification type: ${type}`);
  if (!payload.reference || typeof payload.reference !== 'string') throw new TypeError('reference is required');
  if (type === 'status_changed' && !payload.status) throw new TypeError('status is required');
  return { type, ...render(payload) };
}
module.exports = { TEMPLATES, renderNotification };
