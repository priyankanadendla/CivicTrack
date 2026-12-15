'use strict';

const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { randomUUID } = require('node:crypto');
const { complaintsToCsv } = require('./lib/csv-export');
const { auditDataset } = require('./lib/data-integrity');
const { parseCsv } = require('./lib/csv-import');
const { validateBulkItems } = require('./lib/bulk-validation');
const { validateComplaintInput } = require('./lib/complaint-validation');
const { validateFeedback } = require('./lib/feedback-validation');
const { summarizeFeedback } = require('./lib/feedback');
const { getSlaStatus } = require('./lib/sla');
const { prioritizeWorkQueue } = require('./lib/work-queue');
const { buildTimeline } = require('./lib/timeline');
const { validateTransition } = require('./lib/status-transitions');
const { createBackup } = require('./lib/data-backup');
const { anonymizeComplaints } = require('./lib/privacy-export');
const { hashAuditEvent, verifyAuditChain } = require('./lib/audit-chain');
const { assessDepartmentCapacity } = require('./lib/department-capacity');
const { runReadinessChecks } = require('./lib/readiness-checks');



const ROOT = __dirname;
const PUBLIC_DIR = path.join(ROOT, 'public');
const DATA_FILE = process.env.CIVICTRACK_DATA_FILE || path.join(ROOT, 'data.json');
const PORT = Number(process.env.PORT) || 4200;
const MAX_BODY_BYTES = 1024 * 1024;
const STATUSES = new Set(['Submitted', 'In Progress', 'Resolved', 'Rejected']);
const PRIORITIES = new Set(['Low', 'Medium', 'High']);
const SEARCH_SORT_FIELDS = new Set(['reference', 'title', 'area', 'department', 'priority', 'status']);
const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
};

const seed = {
  departments: [
    { id: 'd1', name: 'Sanitation Department', category: 'Waste & cleanliness' },
    { id: 'd2', name: 'Roads & Infrastructure', category: 'Roads and streetlights' },
    { id: 'd3', name: 'Water Supply', category: 'Water and drainage' },
    { id: 'd4', name: 'Public Health', category: 'Public health services' },
  ],
  complaints: [
    { id: 'p1', reference: 'CT-1001', title: 'Garbage not collected', description: 'Waste has not been collected for several days.', citizen: 'Demo Citizen', area: 'Lakshmi Nagar', department: 'Sanitation Department', priority: 'High', status: 'Submitted' },
    { id: 'p2', reference: 'CT-1002', title: 'Streetlight not working', description: 'Streetlight near the park is not working.', citizen: 'Ravi Kumar', area: 'Green Park Road', department: 'Roads & Infrastructure', priority: 'Medium', status: 'In Progress' },
    { id: 'p3', reference: 'CT-1003', title: 'Low water pressure', description: 'Water pressure is low in the morning.', citizen: 'Sana Ali', area: 'Market Street', department: 'Water Supply', priority: 'Low', status: 'Resolved' },
  ],
};

function recordAudit(data, details) {
  const entries = Array.isArray(data.auditEvents) ? data.auditEvents : [];
  const event = { ...details, timestamp: new Date().toISOString() };
  const previousHash = entries.length ? entries[entries.length - 1].hash : 'GENESIS';
  const hash = hashAuditEvent(event, previousHash);
  entries.push({ event, previousHash, hash });
  data.auditEvents = entries;
}

function ensureDataFile() {
  fs.mkdirSync(path.dirname(DATA_FILE), { recursive: true });
  if (!fs.existsSync(DATA_FILE)) {
    fs.writeFileSync(DATA_FILE, JSON.stringify(seed, null, 2));
  }
}

function readData() {
  ensureDataFile();
  return JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
}

function writeData(data) {
  const temporaryFile = `${DATA_FILE}.${process.pid}.tmp`;
  fs.writeFileSync(temporaryFile, JSON.stringify(data, null, 2));
  fs.renameSync(temporaryFile, DATA_FILE);
}

function sendJson(res, statusCode, payload) {
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
  });
  res.end(JSON.stringify(payload));
}

function readRequestBody(req) {
  return new Promise((resolve, reject) => {
    let body = '';
    let bytes = 0;
    req.setEncoding('utf8');
    req.on('data', (chunk) => {
      bytes += Buffer.byteLength(chunk);
      if (bytes > MAX_BODY_BYTES) {
        reject(Object.assign(new Error('Request body is too large.'), { statusCode: 413 }));
        req.destroy();
        return;
      }
      body += chunk;
    });
    req.on('end', () => {
      if (!body.trim()) return resolve({});
      try {
        resolve(JSON.parse(body));
      } catch {
        reject(Object.assign(new Error('Request body must contain valid JSON.'), { statusCode: 400 }));
      }
    });
    req.on('error', reject);
  });
}

function validateComplaint(input, existing = {}) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    return 'A complaint object is required.';
  }

  const fields = ['title', 'citizen', 'area'];
  for (const field of fields) {
    const value = input[field] ?? existing[field];
    if (typeof value !== 'string' || !value.trim()) {
      return `${field} is required.`;
    }
    if (value.trim().length > 160) {
      return `${field} must be 160 characters or fewer.`;
    }
  }

  const priority = input.priority ?? existing.priority ?? 'Medium';
  const status = input.status ?? existing.status ?? 'Submitted';
  if (!PRIORITIES.has(priority)) return 'Priority must be Low, Medium or High.';
  if (!STATUSES.has(status)) return 'Status is not supported.';
  return null;
}

function getComplaintAnalytics(data) {
  const complaints = data.complaints;
  const countBy = (field, values) => Object.fromEntries(
    values.map((value) => [value, complaints.filter((item) => item[field] === value).length]),
  );
  const resolved = complaints.filter((item) => item.status === 'Resolved').length;
  return {
    total: complaints.length,
    statusCounts: countBy('status', [...STATUSES]),
    priorityCounts: countBy('priority', [...PRIORITIES]),
    departmentCounts: Object.fromEntries(data.departments.map((department) => [
      department.name, complaints.filter((item) => item.department === department.name).length,
    ])),
    resolutionRate: complaints.length ? Math.round((resolved / complaints.length) * 100) : 0,
  };
}

function searchComplaints(complaints, params) {
  const query = (params.get('q') || '').trim().toLowerCase();
  const status = params.get('status') || '';
  const priority = params.get('priority') || '';
  const department = params.get('department') || '';
  const sortBy = params.get('sortBy') || 'reference';
  const sortOrder = params.get('sortOrder') || 'asc';
  const page = Number(params.get('page') || 1);
  const pageSize = Number(params.get('pageSize') || 10);
  if (status && !STATUSES.has(status)) return { error: 'Unsupported status filter.' };
  if (priority && !PRIORITIES.has(priority)) return { error: 'Unsupported priority filter.' };
  if (!SEARCH_SORT_FIELDS.has(sortBy)) return { error: 'Unsupported sort field.' };
  if (!['asc', 'desc'].includes(sortOrder)) return { error: 'Sort order must be asc or desc.' };
  if (!Number.isInteger(page) || page < 1) return { error: 'Page must be a positive integer.' };
  if (!Number.isInteger(pageSize) || pageSize < 1 || pageSize > 100) return { error: 'Page size must be between 1 and 100.' };
  const filtered = complaints.filter((item) => {
    const matchesQuery = !query || [item.reference, item.title, item.description, item.citizen, item.area, item.department]
      .some((value) => String(value || '').toLowerCase().includes(query));
    return matchesQuery && (!status || item.status === status)
      && (!priority || item.priority === priority) && (!department || item.department === department);
  });
  filtered.sort((left, right) => {
    const comparison = String(left[sortBy] || '').toLowerCase()
      .localeCompare(String(right[sortBy] || '').toLowerCase(), undefined, { numeric: true });
    return sortOrder === 'desc' ? -comparison : comparison;
  });
  const total = filtered.length;
  return { items: filtered.slice((page - 1) * pageSize, page * pageSize), page, pageSize, total, totalPages: Math.ceil(total / pageSize) };
}

async function handleApi(req, res, url) {
  if (url.pathname === '/api/data/backup' && req.method === 'GET') {
    try {
      const backup = createBackup(readData());
      res.writeHead(200, {
        'Content-Type': 'application/json; charset=utf-8',
        'Content-Disposition': 'attachment; filename="civictrack-backup.json"',
        'Cache-Control': 'no-store',
        'X-Content-Type-Options': 'nosniff',
      });
      return res.end(JSON.stringify(backup, null, 2));
    } catch {
      return sendJson(res, 500, { error: 'Unable to create a validated backup.' });
    }
  }

  if (url.pathname === '/api/audit/verify' && req.method === 'GET') {
    const entries = readData().auditEvents || [];
    const verification = verifyAuditChain(entries);
    return sendJson(res, 200, {
      ...verification,
      eventCount: entries.length,
      latestHash: entries.length ? entries[entries.length - 1].hash : null,
    });
  }

  if (url.pathname === '/api/departments/workload' && req.method === 'GET') {
    const data = readData();
    const activeStatuses = new Set(['Submitted', 'In Progress']);
    const items = data.departments.map((department) => {
      const related = data.complaints.filter((item) => item.department === department.name);
      const activeCount = related.filter((item) => activeStatuses.has(item.status)).length;
      const capacity = Number.isInteger(department.capacity) && department.capacity > 0
        ? department.capacity : 25;
      return {
        id: department.id,
        name: department.name,
        category: department.category,
        totalComplaints: related.length,
        activeCount,
        resolvedCount: related.filter((item) => item.status === 'Resolved').length,
        capacity: assessDepartmentCapacity({ activeCount, capacity, incoming: 0 }),
      };
    });
    return sendJson(res, 200, { totalDepartments: items.length, items });
  }

  if (url.pathname === '/api/reports/anonymized' && req.method === 'GET') {
    try {
      const data = readData();
      return sendJson(res, 200, {
        generatedAt: new Date().toISOString(),
        total: data.complaints.length,
        complaints: anonymizeComplaints(data.complaints).map((item) => ({
          reference: item.reference,
          title: item.title,
          description: item.description,
          citizen: item.citizen,
          area: item.area,
          department: item.department,
          priority: item.priority,
          status: item.status,
          createdAt: item.createdAt || null,
        })),
      });
    } catch {
      return sendJson(res, 500, { error: 'Unable to generate anonymized report.' });
    }
  }

  if (url.pathname === '/api/operations/readiness' && req.method === 'GET') {
    const data = readData();
    const integrity = auditDataset(data);
    const audit = verifyAuditChain(data.auditEvents || []);
    const report = runReadinessChecks([
      { name: 'data_file_readable', check: () => fs.existsSync(DATA_FILE) },
      { name: 'dataset_integrity', check: () => integrity.valid === true },
      { name: 'audit_chain', check: () => audit.valid === true },
      { name: 'departments_configured', check: () => data.departments.length > 0 },
    ]);
    return sendJson(res, 200, { ...report, checkedAt: new Date().toISOString() });
  }

  if (url.pathname.startsWith('/api/track/')) {
    const trackParts = url.pathname.slice('/api/track/'.length).split('/');
    const reference = decodeURIComponent(trackParts[0] || '');
    const isFeedbackRoute = trackParts.length === 2 && trackParts[1] === 'feedback';
    const data = readData();
    const citizen = (url.searchParams.get('citizen') || '').trim();
    const complaint = data.complaints.find((item) =>
      item.reference.toLowerCase() === reference.toLowerCase()
      && citizen
      && String(item.citizen).trim().toLowerCase() === citizen.toLowerCase()
    );
    if (!complaint) return sendJson(res, 404, { error: 'No matching complaint was found. Check the reference and citizen name.' });

    if (req.method === 'GET') {
      const history = Array.isArray(complaint.statusHistory) ? complaint.statusHistory : [
        { type: 'submitted', status: 'Submitted', timestamp: complaint.createdAt || null },
      ].filter((event) => event.timestamp);
      return sendJson(res, 200, {
        reference: complaint.reference,
        title: complaint.title,
        area: complaint.area,
        department: complaint.department,
        priority: complaint.priority,
        status: complaint.status,
        createdAt: complaint.createdAt || null,
        updatedAt: complaint.updatedAt || complaint.createdAt || null,
        timeline: buildTimeline(history),
        canLeaveFeedback: complaint.status === 'Resolved'
          && !(data.feedback || []).some((entry) => entry.complaintId === complaint.id),
      });
    }

    if (req.method === 'POST' && isFeedbackRoute) {
      if (complaint.status !== 'Resolved') return sendJson(res, 409, { error: 'Feedback is available after a complaint is resolved.' });
      data.feedback = Array.isArray(data.feedback) ? data.feedback : [];
      if (data.feedback.some((entry) => entry.complaintId === complaint.id)) {
        return sendJson(res, 409, { error: 'Feedback has already been submitted for this complaint.' });
      }
      let payload;
      try { payload = await readRequestBody(req); }
      catch (error) { return sendJson(res, error.statusCode || 400, { error: error.message }); }
      const validation = validateFeedback(payload, { maxLength: 1000 });
      if (!validation.valid) return sendJson(res, 400, { error: validation.errors.join(' ') });
      const entry = {
        id: randomUUID(),
        complaintId: complaint.id,
        reference: complaint.reference,
        rating: validation.value.rating,
        comment: validation.value.comment,
        createdAt: new Date().toISOString(),
      };
      data.feedback.push(entry);
      recordAudit(data, { type: 'feedback_submitted', complaintId: complaint.id, rating: entry.rating });
      writeData(data);
      return sendJson(res, 201, { ok: true, feedback: { rating: entry.rating, createdAt: entry.createdAt } });
    }
    return sendJson(res, 405, { error: 'Method not allowed.' });
  }

  if (url.pathname === '/api/analytics/feedback' && req.method === 'GET') {
    try {
      return sendJson(res, 200, summarizeFeedback(readData().feedback || []));
    } catch {
      return sendJson(res, 500, { error: 'Unable to summarize citizen feedback.' });
    }
  }

  if (url.pathname === '/api/operations/queue' && req.method === 'GET') {
    try {
      const now = Date.now();
      const complaints = readData().complaints
        .filter((item) => !['Resolved', 'Rejected'].includes(item.status))
        .map((item) => {
          if (!item.createdAt) return { ...item, sla: { status: 'unavailable', dueAt: null } };
          const sla = getSlaStatus(item, now);
          return { ...item, dueAt: sla.dueAt, sla };
        });
      return sendJson(res, 200, {
        generatedAt: new Date(now).toISOString(),
        total: complaints.length,
        items: prioritizeWorkQueue(complaints, now),
      });
    } catch {
      return sendJson(res, 500, { error: 'Unable to build the operations queue.' });
    }
  }

  if (url.pathname === '/api/complaints/import' && req.method === 'POST') {
    let payload;
    try {
      payload = await readRequestBody(req);
    } catch (error) {
      return sendJson(res, error.statusCode || 400, { error: error.message });
    }

    if (typeof payload.csv !== 'string' || !payload.csv.trim()) {
      return sendJson(res, 400, { error: 'A non-empty csv field is required.' });
    }

    let rows;
    try {
      rows = parseCsv(payload.csv);
    } catch (error) {
      return sendJson(res, 400, { error: error.message });
    }
    if (!rows.length) return sendJson(res, 400, { error: 'The CSV must contain at least one complaint row.' });
    const requiredHeaders = ['title', 'citizen', 'area'];
    const headers = Object.keys(rows[0]);
    const missingHeaders = requiredHeaders.filter((header) => !headers.includes(header));
    if (missingHeaders.length) {
      return sendJson(res, 400, { error: `Missing required CSV columns: ${missingHeaders.join(', ')}.` });
    }

    let validation;
    try {
      validation = validateBulkItems(rows, {
        maxItems: 100,
        validate: (row) => {
          const result = validateComplaintInput(row);
          return result.valid ? true : Object.values(result.errors);
        },
      });
    } catch (error) {
      return sendJson(res, 400, { error: error.message });
    }
    if (!validation.valid) {
      return sendJson(res, 400, {
        error: 'CSV contains invalid complaint rows; no records were imported.',
        validation,
      });
    }

    try {
      const data = readData();
      const importedAt = new Date().toISOString();
      const complaints = rows.map((row) => {
        const normalized = validateComplaintInput(row).value;
        return {
          id: randomUUID(),
          reference: `CT-${randomUUID().slice(0, 8).toUpperCase()}`,
          ...normalized,
          createdAt: importedAt,
          updatedAt: importedAt,
        };
      });
      data.complaints.unshift(...complaints);
      recordAudit(data, { type: 'complaints_imported', count: complaints.length });
      writeData(data);
      return sendJson(res, 201, { imported: complaints.length, complaints });
    } catch {
      return sendJson(res, 500, { error: 'Unable to import complaint records.' });
    }
  }

  if (url.pathname === '/api/complaints/export.csv' && req.method === 'GET') {
    try {
      const csv = complaintsToCsv(readData().complaints);
      res.writeHead(200, {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': 'attachment; filename="civictrack-complaints.csv"',
        'Cache-Control': 'no-store',
        'X-Content-Type-Options': 'nosniff',
      });
      return res.end(csv);
    } catch {
      return sendJson(res, 500, { error: 'Unable to export complaints.' });
    }
  }

  if (url.pathname === '/api/data/integrity' && req.method === 'GET') {
    try {
      return sendJson(res, 200, auditDataset(readData()));
    } catch {
      return sendJson(res, 500, { error: 'Unable to audit application data.' });
    }
  }

  if (url.pathname === '/api/analytics/overview' && req.method === 'GET') {
    try { return sendJson(res, 200, getComplaintAnalytics(readData())); }
    catch { return sendJson(res, 500, { error: 'Unable to calculate complaint analytics.' }); }
  }
  if (url.pathname === '/api/complaints/search' && req.method === 'GET') {
    try {
      const result = searchComplaints(readData().complaints, url.searchParams);
      if (result.error) return sendJson(res, 400, { error: result.error });
      return sendJson(res, 200, result);
    } catch { return sendJson(res, 500, { error: 'Unable to search complaints.' }); }
  }
  if (url.pathname === '/api/dashboard/summary' && req.method === 'GET') {
      const records = readData().complaints;
      const total = records.length;
      const resolved = records.filter((item) => item.status === 'Resolved').length;
      return sendJson(res, 200, { total, submitted: records.filter((item) => item.status === 'Submitted').length, inProgress: records.filter((item) => item.status === 'In Progress').length, resolved, rejected: records.filter((item) => item.status === 'Rejected').length, resolutionRate: total ? Math.round((resolved / total) * 100) : 0 });
    }

  if (url.pathname === '/api/health' && req.method === 'GET') {
    return sendJson(res, 200, { status: 'ok', app: 'CivicTrack' });
  }

  if (url.pathname.startsWith('/api/complaints/') && url.pathname.endsWith('/sla') && req.method === 'GET') {
    const parts = url.pathname.split('/').filter(Boolean);
    const complaintId = parts[2];
    const complaint = readData().complaints.find((item) => item.id === complaintId);
    if (!complaint) return sendJson(res, 404, { error: 'Complaint not found.' });
    if (!complaint.createdAt) return sendJson(res, 422, { error: 'SLA is unavailable for legacy complaints without a creation timestamp.' });
    try { return sendJson(res, 200, getSlaStatus(complaint)); }
    catch { return sendJson(res, 422, { error: 'Unable to calculate SLA for this complaint.' }); }
  }

  const segments = url.pathname.split('/').filter(Boolean);
  const collection = segments[1];
  const id = segments[2];

  if (segments[0] !== 'api' || !['data', 'complaints', 'departments'].includes(collection)) {
    return sendJson(res, 404, { error: 'API route not found.' });
  }

  let data;
  try {
    data = readData();
  } catch {
    return sendJson(res, 500, { error: 'Unable to read application data.' });
  }

  if (collection === 'data' && req.method === 'GET' && segments.length === 2) {
    return sendJson(res, 200, data);
  }
  if (collection === 'data') return sendJson(res, 405, { error: 'Method not allowed.' });

  if (req.method === 'GET' && !id) {
    return sendJson(res, 200, data[collection]);
  }

  if (!['POST', 'PUT', 'DELETE'].includes(req.method)) {
    res.setHeader('Allow', id ? 'GET, PUT, DELETE' : 'GET, POST');
    return sendJson(res, 405, { error: 'Method not allowed.' });
  }

  if (req.method === 'POST' && id) return sendJson(res, 404, { error: 'Record not found.' });
  if (req.method !== 'POST' && !id) return sendJson(res, 400, { error: 'A record ID is required.' });

  if (req.method === 'DELETE') {
    const existing = data[collection].find((item) => item.id === id);
    if (!existing) return sendJson(res, 404, { error: 'Record not found.' });
    data[collection] = data[collection].filter((item) => item.id !== id);
    if (collection === 'complaints') recordAudit(data, { type: 'complaint_deleted', complaintId: id, reference: existing.reference });
    writeData(data);
    return sendJson(res, 200, { ok: true });
  }

  let input;
  try {
    input = await readRequestBody(req);
  } catch (error) {
    return sendJson(res, error.statusCode || 400, { error: error.message });
  }

  if (collection === 'complaints') {
    const current = req.method === 'PUT' ? data.complaints.find((item) => item.id === id) : {};
    if (req.method === 'PUT' && !current) return sendJson(res, 404, { error: 'Record not found.' });
    const validationError = validateComplaint(input, current);
    if (validationError) return sendJson(res, 400, { error: validationError });

    if (req.method === 'POST') {
      const createdAt = new Date().toISOString();
      const complaint = {
        id: randomUUID(),
        reference: `CT-${Date.now().toString(36).toUpperCase()}`,
        title: input.title.trim(),
        description: typeof input.description === 'string' ? input.description.trim() : '',
        citizen: input.citizen.trim(),
        area: input.area.trim(),
        department: typeof input.department === 'string' ? input.department.trim() : '',
        priority: input.priority || 'Medium',
        status: input.status || 'Submitted',
        createdAt,
        updatedAt: createdAt,
        statusHistory: [{ type: 'submitted', status: input.status || 'Submitted', timestamp: createdAt }],
      };
      data.complaints.unshift(complaint);
      recordAudit(data, { type: 'complaint_created', complaintId: complaint.id, reference: complaint.reference, priority: complaint.priority });
      writeData(data);
      return sendJson(res, 201, complaint);
    }

    if (input.status && input.status !== current.status) {
      const transition = validateTransition(current.status, input.status);
      if (!transition.valid) return sendJson(res, 400, { error: transition.reason });
    }
    const updatedAt = new Date().toISOString();
    const updated = {
      ...current,
      ...input,
      id: current.id,
      title: input.title?.trim() ?? current.title,
      citizen: input.citizen?.trim() ?? current.citizen,
      area: input.area?.trim() ?? current.area,
      createdAt: current.createdAt || updatedAt,
      updatedAt,
      statusHistory: [...(Array.isArray(current.statusHistory) ? current.statusHistory : []),
        ...(input.status && input.status !== current.status
          ? [{ type: 'status_changed', from: current.status, status: input.status, timestamp: updatedAt }]
          : [])],
    };
    data.complaints[data.complaints.findIndex((item) => item.id === id)] = updated;
    recordAudit(data, { type: 'complaint_updated', complaintId: id, status: updated.status });
    writeData(data);
    return sendJson(res, 200, updated);
  }

  return sendJson(res, 405, { error: 'Department changes are not supported yet.' });
}

function applySecurityHeaders(res) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  res.setHeader('Content-Security-Policy', "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'none'");
}
function createServer() {
  return http.createServer(async (req, res) => {
    applySecurityHeaders(res);
    const url = new URL(req.url, 'http://localhost');
    if (url.pathname.startsWith('/api/')) {
      try {
        await handleApi(req, res, url);
      } catch {
        if (!res.headersSent) sendJson(res, 500, { error: 'Unexpected server error.' });
      }
      return;
    }

    if (req.method !== 'GET' && req.method !== 'HEAD') {
      res.writeHead(405, { Allow: 'GET, HEAD' });
      return res.end('Method not allowed');
    }

    let requestedPath;
    try { requestedPath = url.pathname === '/' ? '/index.html' : decodeURIComponent(url.pathname); }
    catch { res.writeHead(400); return res.end('Invalid URL path'); }
    const filePath = path.resolve(PUBLIC_DIR, `.${requestedPath}`);
    const relativePath = path.relative(PUBLIC_DIR, filePath);
    if (relativePath.startsWith('..') || path.isAbsolute(relativePath)) {
      res.writeHead(403);
      return res.end('Forbidden');
    }

    fs.readFile(filePath, (error, content) => {
      if (error) {
        res.writeHead(error.code === 'ENOENT' ? 404 : 500);
        return res.end(error.code === 'ENOENT' ? 'Not found' : 'Unable to read file');
      }
      res.writeHead(200, {
        'Content-Type': MIME_TYPES[path.extname(filePath)] || 'application/octet-stream',
        'X-Content-Type-Options': 'nosniff',
      });
      res.end(req.method === 'HEAD' ? undefined : content);
    });
  });
}

if (require.main === module) {
  createServer().listen(PORT, () => {
    console.log(`CivicTrack running at http://localhost:${PORT}`);
  });
}

module.exports = { createServer, validateComplaint, readData, writeData, getComplaintAnalytics, searchComplaints };
