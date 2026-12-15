const test=require('node:test'),a=require('node:assert/strict'),{addBusinessDays}=require('../lib/business-calendar');
test('skips weekends',()=>a.equal(addBusinessDays('2026-12-18',1).toISOString().slice(0,10),'2026-12-21'));
test('skips configured holidays',()=>a.equal(addBusinessDays('2026-12-21',1,['2026-12-22']).toISOString().slice(0,10),'2026-12-23'));
test('zero days preserves date',()=>a.equal(addBusinessDays('2026-12-21',0).toISOString().slice(0,10),'2026-12-21'));
test('rejects negative days',()=>a.throws(()=>addBusinessDays('2026-01-01',-1),TypeError));