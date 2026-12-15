'use strict';
const {test}=require('node:test');const assert=require('node:assert/strict');const {normalizeCoordinates}=require('../lib/coordinates');
test('normalizes numeric strings and rounds precision',()=>assert.deepEqual(normalizeCoordinates({latitude:'16.50612345',longitude:'80.64898765'}),{valid:true,latitude:16.506123,longitude:80.648988,error:null}));
test('rejects nonnumeric and out-of-range values',()=>{assert.equal(normalizeCoordinates({latitude:'north',longitude:80}).valid,false);assert.equal(normalizeCoordinates({latitude:91,longitude:0}).valid,false);});