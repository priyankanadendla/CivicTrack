const test=require('node:test'),a=require('node:assert/strict'),{summarizeComplaints}=require('../lib/complaint-statistics');
test('calculates resolution rate and status counts',()=>{const r=summarizeComplaints([{status:'Resolved'},{status:'Submitted'}]);a.equal(r.resolutionRate,50);a.equal(r.byStatus.Submitted,1)});
test('groups creation dates chronologically',()=>a.deepEqual(Object.keys(summarizeComplaints([{status:'New',createdAt:'2026-02-01'},{status:'New',createdAt:'2026-01-01'}]).createdByDay),['2026-01-01','2026-02-01']));
test('returns zero rate for empty list',()=>a.equal(summarizeComplaints([]).resolutionRate,0));
test('rejects invalid dates',()=>a.throws(()=>summarizeComplaints([{status:'New',createdAt:'bad'}]),TypeError));