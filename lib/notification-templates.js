'use strict';

const DEFAULT_TEMPLATES = Object.freeze({
  complaint_received: {
    subject: 'Your civic complaint {{reference}} was received',
    body: 'Hello {{citizenName}}, we received your report: {{title}}. You can track it using {{reference}}.',
  },
  complaint_assigned: {
    subject: 'Update for complaint {{reference}}',
    body: 'Your complaint has been assigned to {{department}}. Current status: {{status}}.',
  },
  complaint_resolved: {
    subject: 'Complaint {{reference}} has been resolved',
    body: 'The team marked {{title}} as resolved. Please review the outcome and share feedback.',
  },
  sla_escalation: {
    subject: 'Action required: {{reference}}',
    body: 'Complaint {{reference}} is overdue for {{stage}}. Assigned department: {{department}}.',
  },
});

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, character => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[character]);
}

function resolveValue(context, key) {
  return key.split('.').reduce((value, part) => value == null ? undefined : value[part], context);
}

function renderText(template, context, options = {}) {
  if (typeof template !== 'string') throw new TypeError('Template must be a string.');
  if (!context || typeof context !== 'object') throw new TypeError('Template context must be an object.');
  const strict = options.strict !== false;
  return template.replace(/{{\s*([a-zA-Z0-9_.]+)\s*}}/g, (placeholder, key) => {
    const value = resolveValue(context, key);
    if (value === undefined || value === null) {
      if (strict) throw new Error(`Missing notification template value: ${key}`);
      return '';
    }
    return String(value);
  });
}

function validateTemplate(template) {
  if (!template || typeof template !== 'object' || typeof template.subject !== 'string' || typeof template.body !== 'string') {
    throw new TypeError('Notification template requires subject and body strings.');
  }
  const placeholders = [...new Set([template.subject, template.body].join(' ').match(/{{\s*[a-zA-Z0-9_.]+\s*}}/g) || [])]
    .map(value => value.replace(/[{}\s]/g, ''));
  return { valid: true, placeholders };
}

function renderNotification(name, context, options = {}) {
  const templates = { ...DEFAULT_TEMPLATES, ...(options.templates || {}) };
  const template = templates[name];
  if (!template) throw new Error(`Unknown notification template: ${name}`);
  validateTemplate(template);
  const subject = renderText(template.subject, context, options);
  const body = renderText(template.body, context, options);
  return {
    template: name,
    locale: options.locale || 'en',
    subject,
    text: body,
    html: `<p>${escapeHtml(body).replace(/\n/g, '<br>')}</p>`,
  };
}

function listTemplateVariables(templates = DEFAULT_TEMPLATES) {
  return Object.fromEntries(Object.entries(templates).map(([name, template]) => [name, validateTemplate(template).placeholders]));
}

function registerTemplate(registry, name, template) {
  if (!registry || typeof registry !== 'object' || !name) throw new TypeError('Template registry and name are required.');
  validateTemplate(template);
  return { ...registry, [name]: { subject: template.subject, body: template.body } };
}

module.exports = { DEFAULT_TEMPLATES, escapeHtml, resolveValue, renderText, validateTemplate, renderNotification, listTemplateVariables, registerTemplate };
