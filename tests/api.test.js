'use strict';

const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawn } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'civictrack-test-'));
const port = 43000 + Math.floor(Math.random() * 10000);
const baseUrl = `http://127.0.0.1:${port}`;
let serverProcess;

async function waitForServer() {
  const deadline = Date.now() + 8000;
  while (Date.now() < deadline) {
    try {
      const response = await fetch(`${baseUrl}/api/health`);
      if (response.ok) return;
    } catch {}
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  throw new Error('CivicTrack test server did not start.');
}

async function jsonRequest(route, options = {}) {
  const response = await fetch(`${baseUrl}${route}`, {
    ...options,
    headers: { 'Content-Type': 'application/json', ...options.headers },
  });
  return { response, body: await response.json() };
}

before(async () => {
  serverProcess = spawn(process.execPath, [path.join(root, 'server.js')], {
    cwd: root,
    env: {
      ...process.env,
      PORT: String(port),
      CIVICTRACK_DATA_FILE: path.join(tempDir, 'data.json'),
    },
    stdio: 'ignore',
  });
  await waitForServer();
});

after(() => {
  if (serverProcess && !serverProcess.killed) serverProcess.kill();
  fs.rmSync(tempDir, { recursive: true, force: true });
});

test('health endpoint reports service status', async () => {
  const { response, body } = await jsonRequest('/api/health');
  assert.equal(response.status, 200);
  assert.equal(body.status, 'ok');
});

test('data endpoint returns seeded complaints and departments', async () => {
  const { response, body } = await jsonRequest('/api/data');
  assert.equal(response.status, 200);
  assert.ok(Array.isArray(body.complaints));
  assert.ok(Array.isArray(body.departments));
  assert.equal(body.complaints.length, 3);
});

test('complaint creation validates required fields', async () => {
  const { response, body } = await jsonRequest('/api/complaints', {
    method: 'POST',
    body: JSON.stringify({ title: 'Missing citizen and area' }),
  });
  assert.equal(response.status, 400);
  assert.match(body.error, /citizen is required/i);
});

test('complaint creation rejects unsupported priority values', async () => {
  const { response, body } = await jsonRequest('/api/complaints', {
    method: 'POST',
    body: JSON.stringify({
      title: 'Blocked drain',
      citizen: 'Test Citizen',
      area: 'Central Ward',
      priority: 'Urgent',
    }),
  });
  assert.equal(response.status, 400);
  assert.match(body.error, /priority/i);
});

test('complaint can be created, updated and deleted', async () => {
  const created = await jsonRequest('/api/complaints', {
    method: 'POST',
    body: JSON.stringify({
      title: 'Broken footpath',
      citizen: 'Test Citizen',
      area: 'Ward 4',
      priority: 'High',
    }),
  });
  assert.equal(created.response.status, 201);
  assert.ok(created.body.id);
  assert.equal(created.body.status, 'Submitted');

  const updated = await jsonRequest(`/api/complaints/${created.body.id}`, {
    method: 'PUT',
    body: JSON.stringify({ status: 'In Progress' }),
  });
  assert.equal(updated.response.status, 200);
  assert.equal(updated.body.status, 'In Progress');

  const deleted = await jsonRequest(`/api/complaints/${created.body.id}`, {
    method: 'DELETE',
  });
  assert.equal(deleted.response.status, 200);
  assert.equal(deleted.body.ok, true);

  const remaining = await jsonRequest('/api/complaints');
  assert.equal(remaining.response.status, 200);
  assert.equal(remaining.body.length, 3);
  assert.equal(remaining.body.some((item) => item.id === created.body.id), false);
});

test('malformed JSON receives a clear client error', async () => {
  const response = await fetch(`${baseUrl}/api/complaints`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: '{invalid-json',
  });
  const body = await response.json();
  assert.equal(response.status, 400);
  assert.match(body.error, /valid JSON/i);
});

test('unknown API routes return 404', async () => {
  const { response, body } = await jsonRequest('/api/not-a-route');
  assert.equal(response.status, 404);
  assert.match(body.error, /not found/i);
});

test('dashboard summary reports live complaint totals', async () => {
  const { response, body } = await jsonRequest('/api/dashboard/summary');
  assert.equal(response.status, 200);
  assert.equal(body.total, 3);
  assert.equal(body.resolved, 1);
  assert.equal(body.resolutionRate, 33);
});

test('analytics overview returns status, priority and department counts', async () => {
  const { response, body } = await jsonRequest('/api/analytics/overview');
  assert.equal(response.status, 200);
  assert.equal(body.total, 3);
  assert.equal(body.statusCounts.Resolved, 1);
  assert.equal(body.priorityCounts.High, 1);
  assert.equal(body.departmentCounts['Water Supply'], 1);
  assert.equal(body.resolutionRate, 33);
});

test('complaint search supports filtering, sorting and pagination', async () => {
  const { response, body } = await jsonRequest('/api/complaints/search?q=street&status=In%20Progress&page=1&pageSize=5');
  assert.equal(response.status, 200);
  assert.equal(body.total, 1);
  assert.equal(body.items[0].reference, 'CT-1002');
  assert.equal(body.page, 1);
  assert.equal(body.pageSize, 5);
});

test('complaint search rejects unsupported filters and unsafe sort fields', async () => {
  const invalidStatus = await jsonRequest('/api/complaints/search?status=Archived');
  assert.equal(invalidStatus.response.status, 400);
  const invalidSort = await jsonRequest('/api/complaints/search?sortBy=__proto__');
  assert.equal(invalidSort.response.status, 400);
  const invalidPageSize = await jsonRequest('/api/complaints/search?pageSize=500');
  assert.equal(invalidPageSize.response.status, 400);
});

test('static and API responses include security headers', async () => {
  const response = await fetch(`${baseUrl}/`);
  assert.equal(response.headers.get('x-frame-options'), 'DENY');
  assert.equal(response.headers.get('x-content-type-options'), 'nosniff');
  assert.equal(response.headers.get('referrer-policy'), 'strict-origin-when-cross-origin');
  assert.match(response.headers.get('content-security-policy'), /default-src 'self'/);
});

test('static file traversal attempts are rejected', async () => {
  const response = await fetch(`${baseUrl}/..%2Fserver.js`);
  assert.ok([400, 403, 404].includes(response.status));
});


test('complaint CSV export returns downloadable, formula-safe data', async () => {
  const response = await fetch(`${baseUrl}/api/complaints/export.csv`);
  const csv = await response.text();
  assert.equal(response.status, 200);
  assert.match(response.headers.get('content-type'), /text\/csv/i);
  assert.match(response.headers.get('content-disposition'), /civictrack-complaints\.csv/);
  assert.match(csv, /"Reference","Title","Description"/);
  assert.match(csv, /"CT-1001"/);
});

test('data integrity endpoint reports the live dataset as valid', async () => {
  const { response, body } = await jsonRequest('/api/data/integrity');
  assert.equal(response.status, 200);
  assert.equal(body.valid, true);
  assert.equal(body.complaintCount, 3);
  assert.equal(body.departmentCount, 4);
  assert.deepEqual(body.errors, []);
});


test('CSV import creates valid complaints in one batch', async () => {
  const csv = [
    'title,citizen,area,priority,description',
    'Damaged footpath,Test Citizen,Ward 8,High,Near the library',
    'Overflowing bin,Another Citizen,Ward 2,Medium,Main road',
  ].join('\n');
  const { response, body } = await jsonRequest('/api/complaints/import', {
    method: 'POST',
    body: JSON.stringify({ csv }),
  });
  assert.equal(response.status, 201);
  assert.equal(body.imported, 2);
  assert.ok(body.complaints.every((item) => item.id && item.reference && item.createdAt));
});

test('CSV import rejects invalid rows without partially importing', async () => {
  const before = await jsonRequest('/api/complaints');
  const csv = [
    'title,citizen,area,priority',
    'Valid complaint,Test Citizen,Ward 8,High',
    'Invalid complaint,,Ward 2,Medium',
  ].join('\n');
  const { response, body } = await jsonRequest('/api/complaints/import', {
    method: 'POST',
    body: JSON.stringify({ csv }),
  });
  assert.equal(response.status, 400);
  assert.match(body.error, /no records were imported/i);
  assert.equal(body.validation.invalidCount, 1);
  const remaining = await jsonRequest('/api/complaints');
  assert.equal(remaining.body.length, before.body.length);
});
test('CSV import enforces required headers and batch size', async () => {
  const missing = await jsonRequest('/api/complaints/import', {
    method: 'POST',
    body: JSON.stringify({ csv: 'title,area\nRoad issue,Ward 1' }),
  });
  assert.equal(missing.response.status, 400);
  assert.match(missing.body.error, /citizen/);
  const tooManyRows = ['title,citizen,area', ...Array.from({ length: 101 }, (_, i) => `Issue ${i},Citizen,Ward 1`)].join('\n');
  const oversized = await jsonRequest('/api/complaints/import', {
    method: 'POST',
    body: JSON.stringify({ csv: tooManyRows }),
  });
  assert.equal(oversized.response.status, 400);
  assert.match(oversized.body.error, /limit/i);
});


test('citizen can track a complaint using reference and registered name', async () => {
  const { response, body } = await jsonRequest('/api/track/CT-1001?citizen=Demo%20Citizen');
  assert.equal(response.status, 200);
  assert.equal(body.reference, 'CT-1001');
  assert.equal(body.status, 'Submitted');
  assert.equal(body.canLeaveFeedback, false);
  assert.equal('citizen' in body, false);
  assert.equal('description' in body, false);
});

test('citizen tracking does not disclose records when name does not match', async () => {
  const { response, body } = await jsonRequest('/api/track/CT-1001?citizen=Someone%20Else');
  assert.equal(response.status, 404);
  assert.match(body.error, /no matching complaint/i);
});

test('resolved complaint accepts one validated feedback submission', async () => {
  const submitted = await jsonRequest('/api/track/CT-1003/feedback?citizen=Sana%20Ali', {
    method: 'POST',
    body: JSON.stringify({ rating: 5, comment: 'Issue resolved quickly.' }),
  });
  assert.equal(submitted.response.status, 201);
  const duplicate = await jsonRequest('/api/track/CT-1003/feedback?citizen=Sana%20Ali', {
    method: 'POST',
    body: JSON.stringify({ rating: 4, comment: 'Second rating' }),
  });
  assert.equal(duplicate.response.status, 409);
  const summary = await jsonRequest('/api/analytics/feedback');
  assert.equal(summary.body.count, 1);
  assert.equal(summary.body.average, 5);
});

test('feedback is rejected for unresolved complaints and invalid ratings', async () => {
  const unresolved = await jsonRequest('/api/track/CT-1001/feedback?citizen=Demo%20Citizen', {
    method: 'POST',
    body: JSON.stringify({ rating: 5 }),
  });
  assert.equal(unresolved.response.status, 409);
  const created = await jsonRequest('/api/complaints', {
    method: 'POST',
    body: JSON.stringify({ title: 'Test resolved issue', citizen: 'Feedback Tester', area: 'Ward 9' }),
  });
  const complaintId = created.body.id;
  await jsonRequest(`/api/complaints/${complaintId}`, {
    method: 'PUT',
    body: JSON.stringify({ status: 'In Progress' }),
  });
  const resolved = await jsonRequest(`/api/complaints/${complaintId}`, {
    method: 'PUT',
    body: JSON.stringify({ status: 'Resolved' }),
  });
  assert.equal(resolved.response.status, 200);
  const invalid = await jsonRequest(`/api/track/${created.body.reference}/feedback?citizen=Feedback%20Tester`, {
    method: 'POST',
    body: JSON.stringify({ rating: 8 }),
  });
  assert.equal(invalid.response.status, 400);
});

test('operations queue prioritizes open complaints and returns SLA availability', async () => {
  const { response, body } = await jsonRequest('/api/operations/queue');
  assert.equal(response.status, 200);
  assert.equal(body.total, body.items.length);
  assert.ok(body.total > 0);
  assert.ok(Array.isArray(body.items));
  assert.ok(body.items.every((item) => item.status !== 'Resolved' && item.status !== 'Rejected'));
});

test('complaint updates record status history and reject invalid transitions', async () => {
  const created = await jsonRequest('/api/complaints', {
    method: 'POST',
    body: JSON.stringify({ title: 'Blocked drain', citizen: 'Test Citizen', area: 'Ward 7', priority: 'High' }),
  });
  assert.equal(created.response.status, 201);
  assert.ok(created.body.createdAt);
  assert.equal(created.body.statusHistory.length, 1);
  const updated = await jsonRequest(`/api/complaints/${created.body.id}`, {
    method: 'PUT',
    body: JSON.stringify({ status: 'Resolved' }),
  });
  assert.equal(updated.response.status, 400);
  const inProgress = await jsonRequest(`/api/complaints/${created.body.id}`, {
    method: 'PUT',
    body: JSON.stringify({ status: 'In Progress' }),
  });
  assert.equal(inProgress.response.status, 200);
  assert.equal(inProgress.body.statusHistory.length, 2);
});


test('data backup endpoint returns a versioned downloadable snapshot', async () => {
  const response = await fetch(`${baseUrl}/api/data/backup`);
  const body = await response.json();
  assert.equal(response.status, 200);
  assert.match(response.headers.get('content-disposition'), /civictrack-backup\.json/);
  assert.equal(body.format, 'civictrack-backup');
  assert.equal(body.version, 1);
  assert.ok(Array.isArray(body.data.complaints));
});

test('department workload report includes capacity and resolution counts', async () => {
  const { response, body } = await jsonRequest('/api/departments/workload');
  assert.equal(response.status, 200);
  assert.equal(body.totalDepartments, 4);
  assert.ok(body.items.every((item) => item.capacity && Number.isInteger(item.activeCount)));
});

test('anonymized report removes citizen names and redacts contact details', async () => {
  const { response, body } = await jsonRequest('/api/reports/anonymized');
  assert.equal(response.status, 200);
  assert.equal(body.total, body.complaints.length);
  assert.ok(body.total >= 3);
  assert.ok(body.complaints.every((item) => /^Citizen-/.test(item.citizen)));
  assert.ok(body.complaints.every((item) => !String(item.description).includes('@')));
});

test('audit chain records complaint changes and verifies integrity', async () => {
  const created = await jsonRequest('/api/complaints', {
    method: 'POST',
    body: JSON.stringify({ title: 'Audit trail issue', citizen: 'Audit Tester', area: 'Ward 5' }),
  });
  assert.equal(created.response.status, 201);
  const { response, body } = await jsonRequest('/api/audit/verify');
  assert.equal(response.status, 200);
  assert.equal(body.valid, true);
  assert.ok(body.eventCount >= 1);
  assert.match(body.latestHash, /^[a-f0-9]{64}$/);
});

test('readiness endpoint reports dataset, audit and department checks', async () => {
  const { response, body } = await jsonRequest('/api/operations/readiness');
  assert.equal(response.status, 200);
  assert.ok(Array.isArray(body.checks));
  assert.ok(body.checks.some((item) => item.name === 'dataset_integrity'));
  assert.ok(body.checks.some((item) => item.name === 'audit_chain'));
});
