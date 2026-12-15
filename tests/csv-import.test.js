'use strict';
const test=require('node:test');const assert=require('node:assert/strict');
const {parseCsv}=require('../lib/csv-import');
test('maps rows to header names',()=>{assert.deepEqual(parseCsv('title,area\nRoad issue,Ward 1'),[{title:'Road issue',area:'Ward 1'}])});
test('supports quoted commas and escaped quotes',()=>{const rows=parseCsv('title,description\nRoad,"crack, near ""park"""');assert.equal(rows[0].description,'crack, near "park"')});
test('supports embedded newlines in quoted fields',()=>{assert.equal(parseCsv('title,description\nRoad,"line one\nline two"')[0].description,'line one\nline two')});
test('rejects malformed quotes, duplicate headers and row widths',()=>{assert.throws(()=>parseCsv('a,b\n1,"x'),/unterminated/);assert.throws(()=>parseCsv('a,a\n1,2'),/unique/);assert.throws(()=>parseCsv('a,b\n1'),/expected 2/)});
test('handles BOM and CRLF input',()=>{assert.deepEqual(parseCsv('\uFEFFid,title\r\n1,Road'),[{id:'1',title:'Road'}])});
