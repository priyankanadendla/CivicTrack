const test=require('node:test'),assert=require('node:assert/strict');const {runReadinessChecks}=require('../lib/readiness-checks');
test('ready when every probe passes',()=>assert.equal(runReadinessChecks([{name:'storage',check:()=>true}]).status,'ready'));
test('captures probe exceptions',()=>{const r=runReadinessChecks([{name:'db',check:()=>{throw Error('offline')}}]);assert.equal(r.ready,false);assert.equal(r.checks[0].detail,'offline');});
test('marks asynchronous probes not ready',()=>assert.equal(runReadinessChecks([{name:'async',check:()=>Promise.resolve(true)}]).ready,false));