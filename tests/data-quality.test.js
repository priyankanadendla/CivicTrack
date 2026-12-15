const test=require('node:test'),a=require('node:assert/strict'),{auditComplaintRecords}=require('../lib/data-quality');
test('reports missing required fields',()=>a.ok(auditComplaintRecords([{reference:'R1'}]).issues.some(x=>x.field==='title'&&x.code==='missing_required')));
test('detects unknown status and invalid date',()=>{const r=auditComplaintRecords([{reference:'R',title:'x',status:'Unknown',createdAt:'bad'}]);a.ok(r.issues.some(x=>x.code==='unknown_status'));a.ok(r.issues.some(x=>x.code==='invalid_date'))});
test('accepts complete valid record',()=>a.equal(auditComplaintRecords([{reference:'R',title:'x',status:'Submitted',createdAt:'2026-01-01'}]).valid,true));
test('handles non-object records',()=>a.equal(auditComplaintRecords([null]).issues[0].code,'invalid_record'));