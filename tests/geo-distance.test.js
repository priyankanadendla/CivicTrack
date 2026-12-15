const test=require('node:test'),assert=require('node:assert/strict');const {distanceKm,withinRadius}=require('../lib/geo-distance');
test('zero distance for same point',()=>assert.equal(distanceKm({latitude:0,longitude:0},{latitude:0,longitude:0}),0));
test('computes approximate Hyderabad distance',()=>assert.ok(distanceKm({latitude:17.385,longitude:78.4867},{latitude:17.4483,longitude:78.3915})>9));
test('rejects invalid coordinates',()=>assert.throws(()=>distanceKm({latitude:91,longitude:0},{latitude:0,longitude:0}),TypeError));
test('filters radius and sorts nearest first',()=>assert.deepEqual(withinRadius({latitude:0,longitude:0},[{id:'far',latitude:1,longitude:1},{id:'near',latitude:.1,longitude:.1}],20).map(x=>x.id),['near']));