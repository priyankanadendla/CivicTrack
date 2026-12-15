'use strict';
const RULES=[{pattern:/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi,mask:'[REDACTED_EMAIL]'},{pattern:/(?<!\w)(?:\+?\d[\d\s().-]{7,}\d)(?!\w)/g,mask:'[REDACTED_PHONE]'},{pattern:/\b\d{4}[ -]?\d{4}[ -]?\d{4}\b/g,mask:'[REDACTED_ID]'}];
function redactText(s){if(typeof s!=='string')throw new TypeError('string required');return RULES.reduce((v,r)=>v.replace(r.pattern,r.mask),s);}
function redactObject(v){if(Array.isArray(v))return v.map(redactObject);if(v&&typeof v==='object')return Object.fromEntries(Object.entries(v).map(([k,x])=>[k,redactObject(x)]));return typeof v==='string'?redactText(v):v;}
module.exports={redactText,redactObject};