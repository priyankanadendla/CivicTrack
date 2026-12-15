'use strict';
const {createHash}=require('node:crypto');
function canonical(value){if(Array.isArray(value))return '['+value.map(canonical).join(',')+']';if(value&&typeof value==='object')return '{'+Object.keys(value).sort().map(k=>JSON.stringify(k)+':'+canonical(value[k])).join(',')+'}';return JSON.stringify(value);}
function hashAuditEvent(event,previousHash='GENESIS'){if(!event||typeof event!=='object'||Array.isArray(event))throw new TypeError('event must be an object.');return createHash('sha256').update(previousHash+'\n'+canonical(event)).digest('hex');}
function verifyAuditChain(entries){if(!Array.isArray(entries))throw new TypeError('entries must be an array.');let previous='GENESIS';for(let i=0;i<entries.length;i++){const row=entries[i];if(row.previousHash!==previous||row.hash!==hashAuditEvent(row.event,previous))return {valid:false,invalidIndex:i};previous=row.hash;}return {valid:true,invalidIndex:null};}
module.exports={hashAuditEvent,verifyAuditChain};