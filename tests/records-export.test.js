'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const records = require('../lib/records-export');

const source = [
  { reference: 'CT-2', title: 'Pothole', status: 'Resolved', citizen: 'Asha', email: 'asha@example.test' },
  { reference: 'CT-1', title: 'Garbage', status: 'Submitted', citizen: 'Ravi', email: 'ravi@example.test' },
];

test('creates role-projected export snapshots with stable ordering', () => {
  const snapshot = records.exportRecords(source, { role: 'public', sortBy: 'reference', now: '2026-01-01' });
  assert.equal(snapshot.records[0].reference, 'CT-1');
  assert.equal(Object.hasOwn(snapshot.records[0], 'email'), false);
  assert.equal(records.verifyExport(snapshot).valid, true);
});

test('detects modified export records and count mismatches', () => {
  const snapshot = records.exportRecords(source);
  const tampered = { ...snapshot, records: [{ ...snapshot.records[0], title: 'Changed' }] };
  assert.equal(records.verifyExport(tampered).valid, false);
});

test('exports spreadsheet-safe CSV and a matching manifest', () => {
  const snapshot = records.exportRecords([{ reference: '=SUM(A1:A2)', title: 'Road, East' }]);
  const csv = records.toCsv(snapshot);
  assert.match(csv, /'=SUM/);
  assert.match(csv, /"Road, East"/);
  assert.equal(records.exportManifest(snapshot).recordCount, 1);
});
