'use strict';
function filterByDateRange(records,{from=null,to=null,field='createdAt'}={}) {
 if(!Array.isArray(records))throw new TypeError('records must be an array.');
 const start=from===null? -Infinity:Date.parse(from),end=to===null?Infinity:Date.parse(to);
 if(Number.isNaN(start)||Number.isNaN(end)||start>end)throw new RangeError('Date range is invalid.');
 return records.filter(record=>{const timestamp=Date.parse(record[field]);return Number.isFinite(timestamp)&&timestamp>=start&&timestamp<=end;});
}
module.exports={filterByDateRange};