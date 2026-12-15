'use strict';
const {test}=require('node:test');const assert=require('node:assert/strict');const {complaintsToCsv,escapeCsv}=require('../lib/csv-export');
test('quotes and escapes cells',()=>assert.equal(escapeCsv('Road, "North"'),'"Road, ""North"""'));
test('exports stable headers and values',()=>{const csv=complaintsToCsv([{reference:'CT-1',title:'Drain blocked',status:'Submitted'}]);assert.match(csv,/^"Reference","Title"/);assert.match(csv,/"CT-1","Drain blocked"/);});
test('neutralizes spreadsheet formula prefixes',()=>{assert.equal(escapeCsv('=SUM(A1:A2)'),'"\'=SUM(A1:A2)"');assert.equal(escapeCsv('-1+2'),'"\'-1+2"');});
test('rejects non-array input',()=>assert.throws(()=>complaintsToCsv(null),TypeError));
