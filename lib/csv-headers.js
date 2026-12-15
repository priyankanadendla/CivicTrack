'use strict';
function validateCsvHeaders(headers,{required=[],allowUnknown=true}={}) {
 if(!Array.isArray(headers)||headers.some(h=>typeof h!=='string'))throw new TypeError('headers must be an array of strings.');
 const normalized=headers.map(h=>h.trim().toLowerCase());
 const duplicates=[...new Set(normalized.filter((h,i)=>normalized.indexOf(h)!==i))];
 const missing=required.filter(h=>!normalized.includes(h.trim().toLowerCase()));
 const unknown=allowUnknown?[]:normalized.filter(h=>!required.map(x=>x.toLowerCase()).includes(h));
 return {valid:duplicates.length===0&&missing.length===0&&unknown.length===0,duplicates,missing,unknown};
}
module.exports={validateCsvHeaders};