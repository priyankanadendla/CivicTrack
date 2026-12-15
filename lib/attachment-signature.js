'use strict';
const SIGNATURES={
 'image/png':b=>b.length>=8&&b.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])),
 'image/jpeg':b=>b.length>=3&&b[0]===255&&b[1]===216&&b[2]===255,
 'application/pdf':b=>b.length>=5&&b.subarray(0,5).toString('ascii')==='%PDF-'
};
function matchesDeclaredMime(buffer,mimeType){if(!Buffer.isBuffer(buffer))throw new TypeError('buffer must be a Buffer.');const check=SIGNATURES[String(mimeType).toLowerCase()];return Boolean(check&&check(buffer));}
module.exports={matchesDeclaredMime};
