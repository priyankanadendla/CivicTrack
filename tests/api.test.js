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

test('dashboard status breakdown includes every supported status', async () => {
  const { response, body } = await jsonRequest('/api/dashboard/status-breakdown');
  assert.equal(response.status, 200);
  assert.deepEqual(Object.keys(body.counts), ['Submitted', 'In Progress', 'Resolved', 'Rejected']);
  assert.equal(body.total, 3);
});

test('priority breakdown returns low medium and high counts', async () => {
  const { response, body } = await jsonRequest('/api/dashboard/priority-breakdown');
  assert.equal(response.status, 200);
  assert.deepEqual(body.counts, { Low: 1, Medium: 1, High: 1 });
});

test('department workload includes every department and open counts', async () => {
  const { response, body } = await jsonRequest('/api/dashboard/department-workload');
  assert.equal(response.status, 200);
  assert.equal(body.departments.length, 4);
  assert.ok(body.departments.some((item) => item.name === 'Sanitation Department' && item.total === 1 && item.open === 1));
});

test('server-side complaint search matches reference and issue text', async () => {
  const { response, body } = await jsonRequest('/api/complaints/search?q=CT-1001');
  assert.equal(response.status, 200);
  assert.equal(body.total, 1);
  assert.equal(body.complaints[0].title, 'Garbage not collected');
  const empty = await jsonRequest('/api/complaints/search');
  assert.equal(empty.response.status, 400);
});

test('complaint filters combine status and priority', async () => {
  const { response, body } = await jsonRequest('/api/complaints/filter?status=Submitted&priority=High');
  assert.equal(response.status, 200);
  assert.equal(body.total, 1);
  assert.equal(body.complaints[0].reference, 'CT-1001');
  const invalid = await jsonRequest('/api/complaints/filter?status=Unknown');
  assert.equal(invalid.response.status, 400);
});

test('complaint pagination returns stable metadata and validates bounds', async () => {
  const { response, body } = await jsonRequest('/api/complaints/page?page=2&limit=2');
  assert.equal(response.status, 200);
  assert.equal(body.page, 2);
  assert.equal(body.total, 3);
  assert.equal(body.complaints.length, 1);
  const invalid = await jsonRequest('/api/complaints/page?page=0&limit=500');
  assert.equal(invalid.response.status, 400);
});

test('complaint sorting only accepts allowlisted fields', async () => {
  const { response, body } = await jsonRequest('/api/complaints/sort?by=title&direction=asc');
  assert.equal(response.status, 200);
  assert.equal(body.complaints[0].title, 'Garbage not collected');
  const invalid = await jsonRequest('/api/complaints/sort?by=__proto__');
  assert.equal(invalid.response.status, 400);
});

test('recent complaints feed enforces a bounded limit', async () => {
  const { response, body } = await jsonRequest('/api/complaints/recent?limit=2');
  assert.equal(response.status, 200);
  assert.equal(body.count, 2);
  const invalid = await jsonRequest('/api/complaints/recent?limit=1000');
  assert.equal(invalid.response.status, 400);
});

test('public complaint reference lookup returns a matching record', async () => {
  const { response, body } = await jsonRequest('/api/complaints/reference/CT-1002');
  assert.equal(response.status, 200);
  assert.equal(body.complaint.title, 'Streetlight not working');
  const missing = await jsonRequest('/api/complaints/reference/CT-9999');
  assert.equal(missing.response.status, 404);
});

test('citizen complaint listing matches names case-insensitively', async () => {
  const { response, body } = await jsonRequest('/api/citizens/ravi%20kumar/complaints');
  assert.equal(response.status, 200);
  assert.equal(body.total, 1);
  assert.equal(body.complaints[0].reference, 'CT-1002');
});

test('department detail endpoint returns a known department', async () => {
  const { response, body } = await jsonRequest('/api/departments/d1');
  assert.equal(response.status, 200);
  assert.equal(body.department.name, 'Sanitation Department');
  const missing = await jsonRequest('/api/departments/unknown');
  assert.equal(missing.response.status, 404);
});

test('department complaint endpoint scopes records to that department', async () => {
  const { response, body } = await jsonRequest('/api/departments/d2/complaints');
  assert.equal(response.status, 200);
  assert.equal(body.department, 'Roads & Infrastructure');
  assert.equal(body.total, 1);
});

test('public statistics exposes aggregates without citizen personal names', async () => {
  const { response, body } = await jsonRequest('/api/public/statistics');
  assert.equal(response.status, 200);
  assert.equal(body.totalComplaints, 3);
  assert.deepEqual(Object.keys(body), ['totalComplaints', 'byStatus', 'generatedAt']);
  assert.equal(JSON.stringify(body).includes('Ravi Kumar'), false);
});

test('complaint CSV export returns safe headers without citizen names', async () => {
  const response = await fetch(`${baseUrl}/api/complaints/export.csv`);
  const csv = await response.text();
  assert.equal(response.status, 200);
  assert.match(response.headers.get('content-type'), /text\/csv/);
  assert.match(csv, /reference,title,area,department,priority,status/);
  assert.equal(csv.includes('Ravi Kumar'), false);
});

test('complaint receipt returns a citizen-safe subset of fields', async () => {
  const { response, body } = await jsonRequest('/api/complaints/p1/receipt');
  assert.equal(response.status, 200);
  assert.equal(body.receipt.reference, 'CT-1001');
  assert.equal(Object.hasOwn(body.receipt, 'citizen'), false);
  const missing = await jsonRequest('/api/complaints/missing/receipt');
  assert.equal(missing.response.status, 404);
});

test('department search matches department names and categories', async () => {
  const { response, body } = await jsonRequest('/api/departments/search?q=water');
  assert.equal(response.status, 200);
  assert.equal(body.total, 1);
  assert.equal(body.departments[0].id, 'd3');
});

test('priority queue excludes closed cases and ranks high priority first', async () => {
  const { response, body } = await jsonRequest('/api/complaints/priority-queue');
  assert.equal(response.status, 200);
  assert.equal(body.total, 2);
  assert.equal(body.complaints[0].priority, 'High');
});

test('readiness endpoint confirms data store and core collections', async () => {
  const { response, body } = await jsonRequest('/api/health/ready');
  assert.equal(response.status, 200);
  assert.equal(body.status, 'ready');
  assert.equal(body.checks.dataStore, 'ok');
});

test('JSON export is downloadable and contains application collections', async () => {
  const response = await fetch(`${baseUrl}/api/data/export`);
  const body = await response.json();
  assert.equal(response.status, 200);
  assert.match(response.headers.get('content-disposition'), /civictrack-export\.json/);
  assert.ok(Array.isArray(body.data.complaints));
  assert.ok(Array.isArray(body.data.departments));
});
