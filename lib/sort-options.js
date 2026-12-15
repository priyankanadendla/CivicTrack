'use strict';
function parseSortOptions(input,allowedFields,{defaultField,defaultDirection='asc'}={}) {
 if(!Array.isArray(allowedFields)||!allowedFields.length)throw new TypeError('allowedFields must be a non-empty array.');
 const raw=typeof input==='string'?input.trim():'';const [field,direction,...extra]=raw.split(':');
 const selected=allowedFields.includes(field)?field:defaultField;
 const dir=direction?.toLowerCase();
 if(extra.length|| (dir&& !['asc','desc'].includes(dir)))throw new TypeError('sort direction must be asc or desc.');
 if(!selected||!allowedFields.includes(selected))throw new RangeError('No valid sort field is available.');
 return {field:selected,direction:dir||defaultDirection};
}
module.exports={parseSortOptions};