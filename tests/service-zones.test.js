'use strict';
const {test}=require('node:test');const assert=require('node:assert/strict');const {pointInPolygon,findServiceZone}=require('../lib/service-zones');
const boundary=[{latitude:0,longitude:0},{latitude:0,longitude:10},{latitude:10,longitude:10},{latitude:10,longitude:0}];
test('detects points inside and outside a service polygon',()=>{assert.equal(pointInPolygon({latitude:5,longitude:5},boundary),true);assert.equal(pointInPolygon({latitude:15,longitude:5},boundary),false);});
test('finds the first matching zone and validates geometry',()=>{assert.equal(findServiceZone({latitude:5,longitude:5},[{id:'ward-1',boundary}]),'ward-1');assert.throws(()=>pointInPolygon({latitude:0,longitude:0},[]),/three valid/);});