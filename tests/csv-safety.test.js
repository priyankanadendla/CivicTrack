const test=require('node:test'),a=require('node:assert/strict'),{safeCsvCell,toCsv}=require('../lib/csv-safety');
test('prefixes spreadsheet formula cells',()=>a.equal(safeCsvCell('=1+1'),"'=1+1"));
test('keeps ordinary values intact',()=>a.equal(safeCsvCell('CivicTrack'),'CivicTrack'));
test('quotes commas and escapes quotes',()=>a.equal(toCsv([{name:'A, "B"'}],['name']),'"name"\r\n"A, ""B"""'));
test('rejects invalid column definitions',()=>a.throws(()=>toCsv([],['ok',2]),TypeError));