'use strict';

const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { randomUUID } = require('node:crypto');

const ROOT = __dirname;
const PUBLIC_DIR = path.join(ROOT, 'public');
const DATA_FILE = process.env.CIVICTRACK_DATA_FILE || path.join(ROOT, 'data.json');
const PORT = Number(process.env.PORT) || 4200;
const MAX_BODY_BYTES = 1024 * 1024;
const STATUSES = new Set(['Submitted', 'In Progress', 'Resolved', 'Rejected']);
const PRIORITIES = new Set(['Low', 'Medium', 'High']);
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

async function handleApi(req, res, url) {
  if (url.pathname === '/api/data/export' && req.method === 'GET') {
      const data = readData();
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Content-Disposition': 'attachment; filename="civictrack-export.json"', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' });
      return res.end(JSON.stringify({ exportedAt: new Date().toISOString(), data }));
    }

  if (url.pathname === '/api/health/ready' && req.method === 'GET') {
      try {
        const data = readData();
        if (!Array.isArray(data.complaints) || !Array.isArray(data.departments)) throw new Error('Invalid data shape');
        return sendJson(res, 200, { status: 'ready', checks: { dataStore: 'ok', complaints: 'ok', departments: 'ok' } });
      } catch {
        return sendJson(res, 503, { status: 'not_ready', checks: { dataStore: 'failed' } });
      }
    }

  if (url.pathname === '/api/complaints/priority-queue' && req.method === 'GET') {
      const rank = { High: 0, Medium: 1, Low: 2 };
      const complaints = readData().complaints.filter((item) => !['Resolved', 'Rejected'].includes(item.status)).sort((a, b) => (rank[a.priority] ?? 9) - (rank[b.priority] ?? 9));
      return sendJson(res, 200, { total: complaints.length, complaints });
    }

  if (url.pathname === '/api/departments/search' && req.method === 'GET') {
      const query = (url.searchParams.get('q') || '').trim().toLowerCase();
      if (!query) return sendJson(res, 400, { error: 'A non-empty department search query is required.' });
      const departments = readData().departments.filter((item) => [item.name, item.category].some((value) => String(value || '').toLowerCase().includes(query)));
      return sendJson(res, 200, { total: departments.length, departments });
    }

  if (url.pathname.startsWith('/api/complaints/') && url.pathname.endsWith('/receipt') && req.method === 'GET') {
      const id = decodeURIComponent(url.pathname.slice('/api/complaints/'.length, -'/receipt'.length));
      const complaint = readData().complaints.find((item) => item.id === id);
      if (!complaint) return sendJson(res, 404, { error: 'Complaint not found.' });
      return sendJson(res, 200, { receipt: { reference: complaint.reference, title: complaint.title, area: complaint.area, department: complaint.department, priority: complaint.priority, status: complaint.status } });
    }

  if (url.pathname === '/api/complaints/export.csv' && req.method === 'GET') {
      const records = readData().complaints;
      const columns = ['reference', 'title', 'area', 'department', 'priority', 'status'];
      const cell = (value) => {
        let text = String(value ?? '').replace(/\r?\n/g, ' ');
        if (/^[=+@\-]/.test(text)) text = "'" + text;
        return '"' + text.replace(/"/g, '""') + '"';
      };
      const csv = [columns.join(','), ...records.map((item) => columns.map((key) => cell(item[key])).join(','))].join('\r\n');
      res.writeHead(200, { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': 'attachment; filename="civictrack-complaints.csv"', 'X-Content-Type-Options': 'nosniff' });
      return res.end(csv);
    }

  if (url.pathname === '/api/public/statistics' && req.method === 'GET') {
      const records = readData().complaints;
      const byStatus = Object.fromEntries(['Submitted', 'In Progress', 'Resolved', 'Rejected'].map((status) => [status, records.filter((item) => item.status === status).length]));
      return sendJson(res, 200, { totalComplaints: records.length, byStatus, generatedAt: new Date().toISOString() });
    }

  if (url.pathname.startsWith('/api/departments/') && url.pathname.endsWith('/complaints') && req.method === 'GET') {
      const id = decodeURIComponent(url.pathname.slice('/api/departments/'.length, -'/complaints'.length));
      const data = readData();
      const department = data.departments.find((item) => item.id === id);
      if (!department) return sendJson(res, 404, { error: 'Department not found.' });
      const complaints = data.complaints.filter((item) => item.department === department.name);
      return sendJson(res, 200, { department: department.name, total: complaints.length, complaints });
    }

  if (url.pathname.startsWith('/api/departments/') && req.method === 'GET' && !url.pathname.endsWith('/complaints') && !url.pathname.endsWith('/search')) {
      const id = decodeURIComponent(url.pathname.slice('/api/departments/'.length));
      const department = readData().departments.find((item) => item.id === id);
      return department ? sendJson(res, 200, { department }) : sendJson(res, 404, { error: 'Department not found.' });
    }

  if (url.pathname.startsWith('/api/citizens/') && url.pathname.endsWith('/complaints') && req.method === 'GET') {
      const citizen = decodeURIComponent(url.pathname.slice('/api/citizens/'.length, -'/complaints'.length)).trim().toLowerCase();
      if (!citizen) return sendJson(res, 400, { error: 'Citizen name is required.' });
      const complaints = readData().complaints.filter((item) => String(item.citizen || '').trim().toLowerCase() === citizen);
      return sendJson(res, 200, { citizen, total: complaints.length, complaints });
    }

  if (url.pathname.startsWith('/api/complaints/reference/') && req.method === 'GET') {
      const reference = decodeURIComponent(url.pathname.slice('/api/complaints/reference/'.length)).trim().toLowerCase();
      const complaint = readData().complaints.find((item) => String(item.reference || '').toLowerCase() === reference);
      return complaint ? sendJson(res, 200, { complaint }) : sendJson(res, 404, { error: 'Complaint reference not found.' });
    }

  if (url.pathname === '/api/complaints/recent' && req.method === 'GET') {
      const limit = Number(url.searchParams.get('limit') || 5);
      if (!Number.isInteger(limit) || limit < 1 || limit > 50) return sendJson(res, 400, { error: 'Limit must be between 1 and 50.' });
      const complaints = readData().complaints.slice(0, limit);
      return sendJson(res, 200, { complaints, count: complaints.length });
    }

  if (url.pathname === '/api/complaints/sort' && req.method === 'GET') {
      const field = url.searchParams.get('by') || 'reference';
      const direction = url.searchParams.get('direction') || 'asc';
      const allowed = new Set(['reference', 'title', 'citizen', 'area', 'department', 'priority', 'status']);
      if (!allowed.has(field) || !['asc', 'desc'].includes(direction)) return sendJson(res, 400, { error: 'Unsupported sort field or direction.' });
      const complaints = readData().complaints.slice().sort((a, b) => String(a[field] || '').localeCompare(String(b[field] || ''), undefined, { numeric: true }) * (direction === 'asc' ? 1 : -1));
      return sendJson(res, 200, { field, direction, complaints });
    }

  if (url.pathname === '/api/complaints/page' && req.method === 'GET') {
      const page = Number(url.searchParams.get('page') || 1);
      const limit = Number(url.searchParams.get('limit') || 10);
      if (!Number.isInteger(page) || page < 1 || !Number.isInteger(limit) || limit < 1 || limit > 100) return sendJson(res, 400, { error: 'Page must be positive and limit must be between 1 and 100.' });
      const records = readData().complaints;
      return sendJson(res, 200, { page, limit, total: records.length, pages: Math.ceil(records.length / limit), complaints: records.slice((page - 1) * limit, page * limit) });
    }

  if (url.pathname === '/api/complaints/filter' && req.method === 'GET') {
      const params = url.searchParams;
      const allowed = { status: ['Submitted', 'In Progress', 'Resolved', 'Rejected'], priority: ['Low', 'Medium', 'High'] };
      for (const key of Object.keys(allowed)) if (params.has(key) && !allowed[key].includes(params.get(key))) return sendJson(res, 400, { error: 'Unsupported ' + key + ' filter.' });
      let complaints = readData().complaints;
      for (const key of ['status', 'priority', 'department', 'area']) if (params.has(key)) complaints = complaints.filter((item) => String(item[key] || '').toLowerCase() === params.get(key).trim().toLowerCase());
      return sendJson(res, 200, { total: complaints.length, complaints });
    }

  if (url.pathname === '/api/complaints/search' && req.method === 'GET') {
      const query = (url.searchParams.get('q') || '').trim().toLowerCase();
      if (!query) return sendJson(res, 400, { error: 'A non-empty search query is required.' });
      const complaints = readData().complaints.filter((item) => ['reference', 'title', 'description', 'citizen', 'area', 'department'].some((field) => String(item[field] || '').toLowerCase().includes(query)));
      return sendJson(res, 200, { query, total: complaints.length, complaints });
    }

  if (url.pathname === '/api/dashboard/department-workload' && req.method === 'GET') {
      const data = readData();
      const departments = data.departments.map((department) => {
        const assigned = data.complaints.filter((item) => item.department === department.name);
        return { id: department.id, name: department.name, total: assigned.length, open: assigned.filter((item) => !['Resolved', 'Rejected'].includes(item.status)).length };
      });
      return sendJson(res, 200, { departments });
    }

  if (url.pathname === '/api/dashboard/priority-breakdown' && req.method === 'GET') {
      const records = readData().complaints;
      const counts = Object.fromEntries(['Low', 'Medium', 'High'].map((priority) => [priority, records.filter((item) => item.priority === priority).length]));
      return sendJson(res, 200, { counts, total: records.length });
    }

  if (url.pathname === '/api/dashboard/status-breakdown' && req.method === 'GET') {
      const records = readData().complaints;
      const counts = Object.fromEntries(['Submitted', 'In Progress', 'Resolved', 'Rejected'].map((status) => [status, records.filter((item) => item.status === status).length]));
      return sendJson(res, 200, { counts, total: records.length });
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
    const originalLength = data[collection].length;
    data[collection] = data[collection].filter((item) => item.id !== id);
    if (data[collection].length === originalLength) return sendJson(res, 404, { error: 'Record not found.' });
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
      };
      data.complaints.unshift(complaint);
      writeData(data);
      return sendJson(res, 201, complaint);
    }

    const updated = {
      ...current,
      ...input,
      id: current.id,
      title: input.title?.trim() ?? current.title,
      citizen: input.citizen?.trim() ?? current.citizen,
      area: input.area?.trim() ?? current.area,
    };
    data.complaints[data.complaints.findIndex((item) => item.id === id)] = updated;
    writeData(data);
    return sendJson(res, 200, updated);
  }

  return sendJson(res, 405, { error: 'Department changes are not supported yet.' });
}

function createServer() {
  return http.createServer(async (req, res) => {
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

    const requestedPath = url.pathname === '/' ? '/index.html' : decodeURIComponent(url.pathname);
    const filePath = path.resolve(PUBLIC_DIR, `.${requestedPath}`);
    if (!filePath.startsWith(PUBLIC_DIR + path.sep)) {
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

module.exports = { createServer, validateComplaint, readData, writeData };
