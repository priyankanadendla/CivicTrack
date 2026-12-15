'use strict';
const {test}=require('node:test');const assert=require('node:assert/strict');const {resolveMessage}=require('../lib/message-catalog');
const catalogs={en:{update:'Complaint {reference} is {status}.'},te:{update:'ఫిర్యాదు {reference}: {status}.'}};
test('localizes and interpolates templates',()=>assert.equal(resolveMessage({locale:'te',key:'update',params:{reference:'CT-1',status:'Resolved'},catalogs}).text,'ఫిర్యాదు CT-1: Resolved.'));
test('falls back and handles missing keys',()=>{assert.equal(resolveMessage({locale:'fr',key:'update',catalogs}).locale,'en');assert.equal(resolveMessage({locale:'fr',key:'missing',catalogs}).found,false);});