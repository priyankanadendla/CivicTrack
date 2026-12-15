'use strict';
const {createHash}=require('node:crypto');
function stableJson(v){if(Array.isArray(v))return `[${v.map(stableJson).join(',')}]`;if(v&&typeof v==='object')return `{${Object.keys(v).sort().map(k=>`${JSON.stringify(k)}:${stableJson(v[k])}`).join(',')}}`;return JSON.stringify(v);}
function createBackupManifest(data,createdAt=new Date()){const d=new Date(createdAt);if(Number.isNaN(d.getTime()))throw new TypeError('createdAt must be a valid date.');return {algorithm:'sha256',checksum:createHash('sha256').update(stableJson(data)).digest('hex'),createdAt:d.toISOString()};}
function verifyBackupManifest(data,manifest){if(!manifest||manifest.algorithm!=='sha256'||typeof manifest.checksum!=='string')return false;return createBackupManifest(data).checksum===manifest.checksum;}
module.exports={createBackupManifest,verifyBackupManifest};