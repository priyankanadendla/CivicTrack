'use strict';
const {test}=require('node:test');const assert=require('node:assert/strict');const {validateCivicTrackData,createBackup,restoreBackup}=require('../lib/data-backup');const sample={complaints:[{id:'c1',title:'Pothole'}],departments:[{id:'d1',name:'Roads'}]};
test('validates and round-trips versioned backups',()=>{const b=createBackup(sample,{createdAt:'2026-12-15T00:00:00Z'});assert.equal(b.format,'civictrack-backup');assert.deepEqual(restoreBackup(b),sample);});
test('defensively clones backup data',()=>{const b=createBackup(sample);b.data.complaints[0].title='changed';assert.equal(sample.complaints[0].title,'Pothole');});
test('rejects malformed collections, records and versions',()=>{assert.equal(validateCivicTrackData({complaints:[]}).valid,false);assert.throws(()=>createBackup({complaints:[{}],departments:[]}),TypeError);assert.throws(()=>restoreBackup({format:'other',version:1,data:sample}),TypeError);});
