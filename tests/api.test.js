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
      CIVICTRACK_AUDIT_FILE: path.join(tempDir, 'audit-log.jsonl'),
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
  assert.equal(response.headers.get('x-frame-options'), 'DENY');
  assert.equal(response.headers.get('x-content-type-options'), 'nosniff');
  assert.match(response.headers.get('content-security-policy'), /default-src 'self'/);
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
  assert.match(created.body.reference, /^CT-\\d{8}-[A-F0-9]{8}$/);
  assert.equal(created.body.status, 'Submitted');

  const updated = await jsonRequest(`/api/complaints/${created.body.id}`, {
    method: 'PUT',
    body: JSON.stringify({ status: 'In Progress' }),
  });
  assert.equal(updated.response.status, 200);
  assert.equal(updated.body.status, 'In Progress');
  const history = await jsonRequest(`/api/complaints/${created.body.id}/history`);
  assert.equal(history.response.status, 200);
  assert.deepEqual(history.body.map((event) => event.action), ['created', 'status_changed']);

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

test('departments can be created and updated with duplicate protection', async () => {
  const created = await jsonRequest('/api/departments', { method: 'POST', body: JSON.stringify({ name: 'Parks', category: 'Public spaces' }) });
  assert.equal(created.response.status, 201);
  assert.ok(created.body.id);
  const duplicate = await jsonRequest('/api/departments', { method: 'POST', body: JSON.stringify({ name: 'parks' }) });
  assert.equal(duplicate.response.status, 409);
  const updated = await jsonRequest(`/api/departments/${created.body.id}`, { method: 'PUT', body: JSON.stringify({ name: 'Parks & Gardens', category: 'Green spaces' }) });
  assert.equal(updated.response.status, 200);
  assert.equal(updated.body.name, 'Parks & Gardens');
});

test('department deletion is blocked while complaints use it', async () => {
  const response = await jsonRequest('/api/departments/d1', { method: 'DELETE' });
  assert.equal(response.response.status, 409);
});

test('complaint API supports combined filters and pagination metadata', async () => {
  const result = await jsonRequest('/api/complaints?status=Submitted&page=1&pageSize=1&sortBy=reference');
  assert.equal(result.response.status, 200);
  assert.equal(result.body.items.length, 1);
  assert.equal(result.body.totalItems, 1);
  assert.equal(result.body.page, 1);
  assert.equal(result.body.pageSize, 1);
});

test('complaint API rejects invalid sort and pagination parameters', async () => {
  const sort = await jsonRequest('/api/complaints?sortBy=secret');
  assert.equal(sort.response.status, 400);
  const page = await jsonRequest('/api/complaints?page=0');
  assert.equal(page.response.status, 400);
});

test('static application responses include browser security headers', async () => {
  const response = await fetch(baseUrl);
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('x-frame-options'), 'DENY');
  assert.equal(response.headers.get('referrer-policy'), 'no-referrer');
  assert.match(response.headers.get('content-security-policy'), /frame-ancestors 'none'/);
});
