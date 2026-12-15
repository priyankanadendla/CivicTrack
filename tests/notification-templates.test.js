'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const templates = require('../lib/notification-templates');

test('renders localized template values into text and escaped HTML', () => {
  const result = templates.renderNotification('complaint_received', {
    citizenName: '<Asha>', reference: 'CT-1', title: 'Pothole & debris',
  });
  assert.match(result.subject, /CT-1/);
  assert.match(result.html, /&lt;Asha&gt;/);
  assert.match(result.html, /&amp;/);
});

test('requires values for every template placeholder in strict mode', () => {
  assert.throws(() => templates.renderText('Hello {{citizen.name}}', {}, { strict: true }), /Missing notification template value/);
  assert.equal(templates.renderText('Hello {{name}}', {}, { strict: false }), 'Hello ');
});

test('validates templates and lists referenced variables', () => {
  const result = templates.validateTemplate({ subject: 'Hello {{name}}', body: 'Status {{complaint.status}}' });
  assert.deepEqual(result.placeholders.sort(), ['complaint.status', 'name']);
});

test('registers a new template without mutating the existing registry', () => {
  const registry = templates.registerTemplate({}, 'custom', { subject: 'Hi {{name}}', body: 'Thanks {{name}}' });
  assert.equal(registry.custom.subject, 'Hi {{name}}');
  assert.equal(templates.DEFAULT_TEMPLATES.custom, undefined);
});
